//! Signing in with a six-digit code sent by email. Codes and session tokens are only stored as hashes.

use crate::{App, Problem, now};
use axum::{
    Json,
    extract::{FromRequestParts, State},
    http::{HeaderMap, StatusCode, header, request::Parts},
};
use hmac::{Hmac, KeyInit, Mac};
use rusqlite::{Connection, OptionalExtension, params};
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

const MINUTE: i64 = 60_000;
const DAY: i64 = 24 * 60 * MINUTE;
const CODE_LIFE: i64 = 10 * MINUTE;
const TRIES: i64 = 5;
const SESSION_LIFE: i64 = 180 * DAY;

pub fn hex(bytes: impl AsRef<[u8]>) -> String {
    bytes.as_ref().iter().map(|byte| format!("{byte:02x}")).collect()
}

fn random<const N: usize>() -> [u8; N] {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).expect("the system has no randomness");
    bytes
}

fn new_code() -> String {
    // Numbers above the last full million are thrown away, so every code is equally likely
    loop {
        let number = u32::from_be_bytes(random());
        if number < u32::MAX - u32::MAX % 1_000_000 {
            return format!("{:06}", number % 1_000_000);
        }
    }
}

fn code_mac(app: &App, email: &str, code: &str) -> Hmac<Sha256> {
    let mut mac = Hmac::<Sha256>::new_from_slice(&app.secret).expect("any key length works");
    mac.update(format!("{email}:{code}").as_bytes());
    mac
}

fn clean_email(text: &str) -> Result<String, Problem> {
    let email = text.trim().to_lowercase();
    let parts: Vec<&str> = email.split('@').collect();
    let fine = email.len() <= 254
        && email.bytes().all(|byte| byte.is_ascii_graphic())
        && matches!(parts[..], [name, domain] if !name.is_empty() && domain.contains('.') && !domain.starts_with('.') && !domain.ends_with('.'))
        && email.parse::<lettre::Address>().is_ok();
    if fine { Ok(email) } else { Err(Problem(StatusCode::BAD_REQUEST, "That email address does not look right.")) }
}

/// Counts this request, and says no when there were too many
fn allow(db: &Connection, key: &str, most: i64, window: i64) -> Result<bool, Problem> {
    let now = now();
    db.execute("DELETE FROM requests WHERE at < ?1", [now - DAY])?;
    let count: i64 =
        db.query_row("SELECT count(*) FROM requests WHERE key = ?1 AND at > ?2", params![key, now - window], |row| row.get(0))?;
    if count >= most {
        return Ok(false);
    }
    db.execute("INSERT INTO requests VALUES (?1, ?2)", params![key, now])?;
    Ok(true)
}

/// The proxy in front adds the caller's address at the end; anything before that is the caller's own claim
fn caller(headers: &HeaderMap) -> String {
    let list = headers.get("x-forwarded-for").and_then(|value| value.to_str().ok()).unwrap_or("");
    list.rsplit(',').next().unwrap_or("").trim().to_string()
}

#[derive(Deserialize)]
pub struct CodeRequest {
    email: String,
}

pub async fn send_code(State(app): State<App>, headers: HeaderMap, Json(body): Json<CodeRequest>) -> Result<Json<Value>, Problem> {
    let email = clean_email(&body.email)?;
    let code = new_code();
    {
        let db = app.db();
        if !allow(&db, &format!("ip:{}", caller(&headers)), 10, 60 * MINUTE)? {
            return Err(Problem(StatusCode::TOO_MANY_REQUESTS, "Too many codes. Try again in an hour."));
        }
        if !allow(&db, &format!("email:{email}"), 3, 15 * MINUTE)? {
            return Err(Problem(StatusCode::TOO_MANY_REQUESTS, "Too many codes. Try again in 15 minutes."));
        }
        if !welcome(&app, &db, &email)? {
            return Ok(sent());
        }
        db.execute(
            "INSERT OR REPLACE INTO codes (email, hash, expires) VALUES (?1, ?2, ?3)",
            params![email, hex(code_mac(&app, &email, &code).finalize().into_bytes()), now() + CODE_LIFE],
        )?;
    }
    app.mail.send(&email, &code).await.map_err(|error| {
        eprintln!("mail failed: {error}");
        Problem(StatusCode::BAD_GATEWAY, "The email could not be sent. Try again.")
    })?;
    Ok(sent())
}

/// Whoever has an account, and anyone new as long as sign-up is open and there is a place left
fn welcome(app: &App, db: &Connection, email: &str) -> Result<bool, Problem> {
    let known = db.query_row("SELECT 1 FROM users WHERE email = ?1", [email], |_| Ok(())).optional()?.is_some();
    Ok(known || (!app.closed && db.query_row("SELECT count(*) FROM users", [], |row| row.get::<_, i64>(0))? < app.members))
}

/// The same whether or not the account exists, also when no one new can sign up
fn sent() -> Json<Value> {
    Json(json!({ "sent": true }))
}

#[derive(Deserialize)]
pub struct Login {
    email: String,
    code: String,
}

pub async fn login(State(app): State<App>, Json(body): Json<Login>) -> Result<Json<Value>, Problem> {
    const WRONG: Problem = Problem(StatusCode::BAD_REQUEST, "That code is wrong or too old.");
    let email = clean_email(&body.email)?;
    let mut db = app.db();
    let row: Option<(String, i64, i64)> = db
        .query_row("SELECT hash, expires, tries FROM codes WHERE email = ?1", [&email], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
        .optional()?;
    let Some((hash, expires, tries)) = row else { return Err(WRONG) };
    if expires < now() || tries >= TRIES {
        return Err(WRONG);
    }
    db.execute("UPDATE codes SET tries = tries + 1 WHERE email = ?1", [&email])?;
    let wanted: Vec<u8> = (0..hash.len()).step_by(2).filter_map(|at| u8::from_str_radix(&hash[at..at + 2], 16).ok()).collect();
    if code_mac(&app, &email, body.code.trim()).verify_slice(&wanted).is_err() {
        return Err(WRONG);
    }
    let token = hex(random::<32>());
    let step = db.transaction()?;
    // Asked again: the last place may have been taken since the code was sent
    if !welcome(&app, &step, &email)? {
        return Err(Problem(StatusCode::FORBIDDEN, "All places are taken. Nobody new can sign up right now."));
    }
    step.execute("DELETE FROM codes WHERE email = ?1", [&email])?;
    step.execute("DELETE FROM sessions WHERE used < ?1", [now() - SESSION_LIFE])?;
    step.execute("INSERT OR IGNORE INTO users (email, created) VALUES (?1, ?2)", params![email, now()])?;
    step.execute(
        "INSERT INTO sessions SELECT ?1, id, ?2 FROM users WHERE email = ?3",
        params![hex(Sha256::digest(&token)), now(), email],
    )?;
    step.commit()?;
    Ok(Json(json!({ "token": token, "email": email })))
}

/// Whoever the session token belongs to
pub struct User {
    pub id: i64,
    token_hash: String,
}

impl FromRequestParts<App> for User {
    type Rejection = Problem;

    async fn from_request_parts(parts: &mut Parts, app: &App) -> Result<Self, Problem> {
        const SIGNED_OUT: Problem = Problem(StatusCode::UNAUTHORIZED, "Please sign in.");
        let header = parts.headers.get(header::AUTHORIZATION).and_then(|value| value.to_str().ok());
        let token = header.and_then(|value| value.strip_prefix("Bearer ")).ok_or(SIGNED_OUT)?;
        let token_hash = hex(Sha256::digest(token));
        let db = app.db();
        let id = db
            .query_row("SELECT user FROM sessions WHERE token_hash = ?1 AND used > ?2", params![token_hash, now() - SESSION_LIFE], |row| {
                row.get(0)
            })
            .optional()?
            .ok_or(SIGNED_OUT)?;
        db.execute("UPDATE sessions SET used = ?1 WHERE token_hash = ?2", params![now(), token_hash])?;
        Ok(User { id, token_hash })
    }
}

pub async fn logout(State(app): State<App>, user: User) -> Result<StatusCode, Problem> {
    app.db().execute("DELETE FROM sessions WHERE token_hash = ?1", [user.token_hash])?;
    Ok(StatusCode::NO_CONTENT)
}

/// Deletes the account with everything in it
pub async fn delete_account(State(app): State<App>, user: User) -> Result<StatusCode, Problem> {
    app.db().execute("DELETE FROM users WHERE id = ?1", [user.id])?;
    Ok(StatusCode::NO_CONTENT)
}
