//! The Sticky Shoes server: sign in by email, and keep each person's data.

mod auth;
mod db;
mod food;
mod goals;
mod google;
mod label;
mod mail;
mod route;
mod sync;
mod talk;
#[cfg(test)]
mod tests;

use axum::{
    Json, Router,
    extract::DefaultBodyLimit,
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{delete, get, post},
};
use rusqlite::Connection;
use std::{
    env,
    error::Error,
    sync::{Arc, Mutex, MutexGuard},
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Clone)]
pub struct App {
    db: Arc<Mutex<Connection>>,
    mail: Arc<mail::Mail>,
    secret: Arc<[u8]>,
    /// Only those who already have an account can sign in
    closed: bool,
    /// So many accounts there can be in all. Whoever has one signs in as often as they like.
    members: i64,
    google: Arc<google::Google>,
    kitchen: Arc<food::Kitchen>,
    /// Who sees what the questions cost
    admin: Option<i64>,
}

impl App {
    fn db(&self) -> MutexGuard<'_, Connection> {
        // A panic elsewhere rolls its transaction back, so the connection is still good
        self.db.lock().unwrap_or_else(|broken| broken.into_inner())
    }
}

/// An error the phone can show as it is
pub struct Problem(StatusCode, &'static str);

impl Problem {
    const BROKEN: Problem = Problem(StatusCode::INTERNAL_SERVER_ERROR, "The server has a problem. Try again later.");
}

impl From<rusqlite::Error> for Problem {
    fn from(error: rusqlite::Error) -> Self {
        eprintln!("database: {error}");
        Self::BROKEN
    }
}

impl IntoResponse for Problem {
    fn into_response(self) -> Response {
        (self.0, Json(serde_json::json!({ "error": self.1 }))).into_response()
    }
}

fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |time| time.as_millis() as i64)
}

fn routes(app: App) -> Router {
    Router::new()
        .route("/v1/health", get(|| async { "ok" }))
        .route("/v1/code", post(auth::send_code))
        .route("/v1/login", post(auth::login))
        .route("/v1/logout", post(auth::logout))
        .route("/v1/account", delete(auth::delete_account))
        .route("/v1/sync", post(sync::sync))
        .route("/v1/route", post(route::route))
        .route("/v1/places", get(route::places))
        .route("/v1/google/{part}", get(google::google))
        .route("/v1/food", get(food::open).post(food::food))
        .route("/v1/label", post(label::label))
        .route("/v1/talk", post(talk::talk))
        .route("/v1/goals", post(goals::goals))
        .route("/v1/ideas", post(goals::ideas))
        .route("/v1/lines", post(goals::lines))
        .route("/v1/credits", get(food::credits).post(food::paid))
        .layer(DefaultBodyLimit::max(8 * 1024 * 1024))
        .with_state(app)
}

async fn stop_signal() {
    let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).expect("no signals here");
    tokio::select! {
        _ = term.recv() => {}
        _ = tokio::signal::ctrl_c() => {}
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error + Send + Sync>> {
    let path = env::var("DB_PATH").unwrap_or_else(|_| "stickyshoes.db".into());
    // `stickyshoes-server backup <file>` writes a consistent copy while the server keeps running
    if let [_, command, file] = &env::args().collect::<Vec<_>>()[..]
        && command == "backup"
    {
        Connection::open(path)?.execute("VACUUM INTO ?1", [file])?;
        return Ok(());
    }
    let secret = env::var("CODE_SECRET").map_err(|_| "CODE_SECRET is not set")?;
    if secret.len() < 32 {
        return Err("CODE_SECRET must be at least 32 characters".into());
    }
    let mail = mail::Mail::new(&env::var("SMTP_URL")?, &env::var("MAIL_FROM")?)?;
    let closed = env::var("SIGN_UP").is_ok_and(|value| value == "closed");
    let members = match env::var("MEMBERS") {
        Ok(value) if !value.is_empty() => value.parse().map_err(|_| "MEMBERS has to be a number")?,
        _ => 5,
    };
    let app = App { db: Arc::new(Mutex::new(db::open(&path)?)), mail: Arc::new(mail), secret: secret.into_bytes().into(), closed, members, google: Arc::new(google::Google::from_env()), kitchen: Arc::new(food::Kitchen::from_env()), admin: env::var("ADMIN").ok().and_then(|id| id.parse().ok()) };
    let listener = tokio::net::TcpListener::bind(env::var("LISTEN").unwrap_or_else(|_| "127.0.0.1:8091".into())).await?;
    println!("listening on {}, sign-up {}, at most {members} accounts", listener.local_addr()?, if closed { "closed" } else { "open" });
    axum::serve(listener, routes(app)).with_graceful_shutdown(stop_signal()).await?;
    Ok(())
}
