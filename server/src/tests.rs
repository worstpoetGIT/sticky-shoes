use super::*;
use axum::{
    body::{Body, to_bytes},
    http::Request,
};
use serde_json::{Value, json};
use tower::ServiceExt;

fn app() -> App {
    App {
        db: Arc::new(Mutex::new(db::open(":memory:").unwrap())),
        mail: Arc::new(mail::Mail::Kept(Mutex::default())),
        secret: Arc::from(&b"0123456789abcdef0123456789abcdef"[..]),
        closed: false,
        google: Arc::new(google::Google::new(None, "", 0, 0)),
    }
}

async fn call(app: &App, method: &str, path: &str, token: &str, body: Value) -> (u16, Value) {
    let request = Request::builder()
        .method(method)
        .uri(path)
        .header("content-type", "application/json")
        .header("authorization", format!("Bearer {token}"))
        .body(Body::from(body.to_string()))
        .unwrap();
    let answer = routes(app.clone()).oneshot(request).await.unwrap();
    let status = answer.status().as_u16();
    let bytes = to_bytes(answer.into_body(), usize::MAX).await.unwrap();
    (status, serde_json::from_slice(&bytes).unwrap_or(Value::Null))
}

fn last_code(app: &App) -> String {
    let mail::Mail::Kept(codes) = &*app.mail else { unreachable!() };
    codes.lock().unwrap().last().unwrap().clone()
}

async fn sign_in(app: &App, email: &str) -> String {
    assert_eq!(call(app, "POST", "/v1/code", "", json!({ "email": email })).await.0, 200);
    let (status, answer) = call(app, "POST", "/v1/login", "", json!({ "email": email, "code": last_code(app) })).await;
    assert_eq!(status, 200);
    answer["token"].as_str().unwrap().to_string()
}

fn water(id: &str, ml: Value, updated: i64) -> Value {
    json!({ "kind": "water", "id": id, "data": ml, "updated": updated })
}

#[tokio::test]
async fn a_code_works_once_and_only_for_its_email() {
    let app = app();
    call(&app, "POST", "/v1/code", "", json!({ "email": "One@Example.com " })).await;
    let code = last_code(&app);
    assert_eq!(call(&app, "POST", "/v1/login", "", json!({ "email": "two@example.com", "code": code })).await.0, 400);
    assert_eq!(call(&app, "POST", "/v1/login", "", json!({ "email": "one@example.com", "code": code })).await.0, 200);
    assert_eq!(call(&app, "POST", "/v1/login", "", json!({ "email": "one@example.com", "code": code })).await.0, 400);
}

#[tokio::test]
async fn with_sign_up_closed_only_known_people_get_a_code() {
    let mut app = app();
    sign_in(&app, "one@example.com").await;
    app.closed = true;
    let sent = |app: &App| {
        let mail::Mail::Kept(codes) = &*app.mail else { unreachable!() };
        codes.lock().unwrap().len()
    };
    assert_eq!(sent(&app), 1);
    // The answer does not give away who has an account
    assert_eq!(call(&app, "POST", "/v1/code", "", json!({ "email": "new@example.com" })).await, (200, json!({ "sent": true })));
    assert_eq!(sent(&app), 1);
    assert_eq!(call(&app, "POST", "/v1/login", "", json!({ "email": "new@example.com", "code": last_code(&app) })).await.0, 400);
    sign_in(&app, "One@example.com").await;
    assert_eq!(sent(&app), 2);
    let people: i64 = app.db().query_row("SELECT count(*) FROM users", [], |row| row.get(0)).unwrap();
    assert_eq!(people, 1);
}

#[tokio::test]
async fn guessing_and_flooding_are_stopped() {
    let app = app();
    let email = json!({ "email": "a@example.com" });
    call(&app, "POST", "/v1/code", "", email.clone()).await;
    let code = last_code(&app);
    let wrong = if code == "000000" { "000001" } else { "000000" };
    for _ in 0..5 {
        assert_eq!(call(&app, "POST", "/v1/login", "", json!({ "email": "a@example.com", "code": wrong })).await.0, 400);
    }
    assert_eq!(call(&app, "POST", "/v1/login", "", json!({ "email": "a@example.com", "code": code })).await.0, 400);
    assert_eq!(call(&app, "POST", "/v1/code", "", email.clone()).await.0, 200);
    assert_eq!(call(&app, "POST", "/v1/code", "", email.clone()).await.0, 200);
    assert_eq!(call(&app, "POST", "/v1/code", "", email).await.0, 429);
    for bad in ["", "a", "a@b", "a@b.c\nBcc: d@e.f", "a b@c.de"] {
        assert_eq!(call(&app, "POST", "/v1/code", "", json!({ "email": bad })).await.0, 400, "{bad}");
    }
}

#[tokio::test]
async fn people_only_see_their_own_data() {
    let app = app();
    let (one, two) = (sign_in(&app, "one@example.com").await, sign_in(&app, "two@example.com").await);
    call(&app, "POST", "/v1/sync", &one, json!({ "since": 0, "records": [water("w", json!(750), 5)] })).await;
    let (_, answer) = call(&app, "POST", "/v1/sync", &two, json!({ "since": 0, "records": [] })).await;
    assert_eq!(answer["records"], json!([]));
    assert_eq!(call(&app, "POST", "/v1/sync", "nonsense", json!({ "since": 0, "records": [] })).await.0, 401);
}

#[tokio::test]
async fn the_newest_change_wins_and_deleting_travels() {
    let app = app();
    let token = sign_in(&app, "one@example.com").await;
    let send = |since: i64, records: Value| {
        let (app, token) = (app.clone(), token.clone());
        async move { call(&app, "POST", "/v1/sync", &token, json!({ "since": since, "records": records })).await.1 }
    };
    let first = send(0, json!([water("w", json!(750), 10)])).await;
    send(0, json!([water("w", json!(1), 9)])).await;
    assert_eq!(send(0, json!([])).await["records"][0]["data"], 750);
    let since = first["seq"].as_i64().unwrap();
    let deleted = send(since, json!([water("w", Value::Null, 11)])).await;
    assert_eq!(deleted["records"], json!([water("w", Value::Null, 11)]));
    assert_eq!(send(deleted["seq"].as_i64().unwrap(), json!([])).await["records"], json!([]));
}

#[tokio::test]
async fn long_lists_come_in_pages() {
    let app = app();
    let token = sign_in(&app, "one@example.com").await;
    for page in 0..2 {
        let records: Vec<Value> = (0..150).map(|n| water(&format!("{page}-{n}"), json!(1), 1)).collect();
        call(&app, "POST", "/v1/sync", &token, json!({ "since": 1_000_000, "records": records })).await;
    }
    let (_, first) = call(&app, "POST", "/v1/sync", &token, json!({ "since": 0, "records": [] })).await;
    let (_, second) = call(&app, "POST", "/v1/sync", &token, json!({ "since": first["seq"], "records": [] })).await;
    assert_eq!((first["records"].as_array().unwrap().len(), first["more"].clone()), (200, json!(true)));
    assert_eq!((second["records"].as_array().unwrap().len(), second["more"].clone()), (100, json!(false)));
}

#[tokio::test]
async fn signing_out_and_deleting_the_account() {
    let app = app();
    let (phone, tablet) = (sign_in(&app, "one@example.com").await, sign_in(&app, "one@example.com").await);
    let nothing = json!({ "since": 0, "records": [] });
    call(&app, "POST", "/v1/sync", &phone, json!({ "since": 0, "records": [water("w", json!(750), 5)] })).await;
    assert_eq!(call(&app, "POST", "/v1/logout", &tablet, Value::Null).await.0, 204);
    assert_eq!(call(&app, "POST", "/v1/sync", &tablet, nothing.clone()).await.0, 401);
    assert_eq!(call(&app, "DELETE", "/v1/account", &phone, Value::Null).await.0, 204);
    assert_eq!(call(&app, "POST", "/v1/sync", &phone, nothing).await.0, 401);
    let left: i64 = app.db().query_row("SELECT (SELECT count(*) FROM records) + (SELECT count(*) FROM users)", [], |row| row.get(0)).unwrap();
    assert_eq!(left, 0);
}

/// Stands in for Google, and counts how often it was asked
async fn someone_else() -> (String, Arc<Mutex<Vec<String>>>) {
    let asked: Arc<Mutex<Vec<String>>> = Arc::default();
    let heard = asked.clone();
    let answer = move |request: Request<Body>| async move {
        let key = request.headers().get("x-goog-api-key").map(|key| key.to_str().unwrap().to_string());
        heard.lock().unwrap().push(format!("{} {}", request.uri(), key.unwrap_or_default()));
        Json(json!({ "temperature": 9 }))
    };
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = format!("http://{}", listener.local_addr().unwrap());
    tokio::spawn(async move { axum::serve(listener, Router::new().fallback(answer)).await });
    (address, asked)
}

#[tokio::test]
async fn google_is_asked_once_for_everyone_nearby() {
    let (address, asked) = someone_else().await;
    let app = App { google: Arc::new(google::Google::new(Some("secret".into()), &address, 2, 100)), ..app() };
    let near = "/v1/google/now?lat=53.3441&lon=-6.2675";
    assert_eq!(call(&app, "GET", near, "", json!({})).await.0, 401, "only who is signed in");
    let token = sign_in(&app, "one@example.com").await;
    let other = sign_in(&app, "two@example.com").await;
    assert_eq!(call(&app, "GET", near, &token, json!({})).await, (200, json!({ "temperature": 9 })));
    assert_eq!(call(&app, "GET", "/v1/google/now?lat=53.3502&lon=-6.2601", &other, json!({})).await.0, 200);
    assert_eq!(*asked.lock().unwrap(), ["/currentConditions:lookup?location.latitude=53.35&location.longitude=-6.25 secret"]);
    assert_eq!(call(&app, "GET", "/v1/google/days?lat=53.3441&lon=-6.2675", &token, json!({})).await.0, 200);
    let (status, answer) = call(&app, "GET", "/v1/google/hours?lat=53.3441&lon=-6.2675", &token, json!({})).await;
    assert_eq!((status, answer.to_string().contains("used up")), (429, true));
    assert_eq!(call(&app, "GET", near, &token, json!({})).await.0, 200, "what is known still comes");
    assert_eq!(asked.lock().unwrap().len(), 2);
    assert_eq!(call(&app, "GET", "/v1/google/secrets?lat=1&lon=1", &token, json!({})).await.0, 404);
    assert_eq!(call(&app, "GET", "/v1/google/now?lat=95&lon=1", &token, json!({})).await.0, 400);
}
