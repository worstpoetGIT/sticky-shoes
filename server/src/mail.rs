use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor, message::Mailbox};

pub enum Mail {
    Smtp { transport: AsyncSmtpTransport<Tokio1Executor>, from: Mailbox },
    #[cfg(test)]
    Kept(std::sync::Mutex<Vec<String>>),
}

type Failure = Box<dyn std::error::Error + Send + Sync>;

impl Mail {
    pub fn new(url: &str, from: &str) -> Result<Self, Failure> {
        Ok(Self::Smtp { transport: AsyncSmtpTransport::<Tokio1Executor>::from_url(url)?.build(), from: from.parse()? })
    }

    pub async fn send(&self, to: &str, code: &str) -> Result<(), Failure> {
        match self {
            Self::Smtp { transport, from } => {
                let message = Message::builder()
                    .from(from.clone())
                    .to(to.parse()?)
                    .subject(format!("{code} is your Sticky Shoes code"))
                    .body(format!(
                        "Your Sticky Shoes sign-in code is {code}\n\nIt works for 10 minutes. If you did not ask for it, ignore this email.\n"
                    ))?;
                transport.send(message).await?;
            }
            #[cfg(test)]
            Self::Kept(codes) => codes.lock().unwrap().push(code.to_string()),
        }
        Ok(())
    }
}
