//! Apps on the watch: a signed package is uploaded (service 0x28), then installed by the watch (service 0x2A).
//!
//! The watch leads the upload: it asks for the hash, names the size of a unit, then asks for piece after piece.

use serde_json::Value;

use std::fs::File;
use std::io::{Read, Seek, SeekFrom};

use crate::crypto::sha256_of;
use crate::link::SUCCESS;
use crate::tlv::Tlv;

pub const UPLOAD: u8 = 0x28;
pub const FILE: u8 = 0x02;
pub const HASH: u8 = 0x03;
pub const CONSULT: u8 = 0x04;
pub const ASK_CHUNK: u8 = 0x05;
pub const CHUNK: u8 = 0x06;
pub const RECEIVED: u8 = 0x07;
pub const UPLOAD_ERROR: u8 = 0x08;

pub const SERVICE: u8 = 0x2A;
pub const REMOVE: u8 = 0x01;
pub const STATUS: u8 = 0x02;
pub const LIST: u8 = 0x03;

pub const INSTALLED: u64 = 102;
pub const REFUSED: u64 = 103;
pub const REMOVED: u64 = 105;
pub const NOT_REMOVED: u64 = 106;

const APP_FILE: u8 = 6;
const SIGNED: &[u8] = b"hw signed app   ";

/// A signed `.bin`: `BE | package | files | signature`
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Package {
    pub name: String,
    pub version: String,
    pub data: Vec<u8>,
}

struct Reader<'a>(&'a [u8]);

impl<'a> Reader<'a> {
    fn take(&mut self, length: usize) -> Option<&'a [u8]> {
        let (taken, rest) = self.0.split_at_checked(length)?;
        self.0 = rest;
        Some(taken)
    }

    fn number(&mut self, bytes: usize) -> Option<usize> {
        let number = self.take(bytes)?.iter().fold(0u64, |sum, &byte| sum << 8 | u64::from(byte));
        usize::try_from(number).ok()
    }

    fn text(&mut self) -> Option<&'a str> {
        let length = self.number(4)?;
        std::str::from_utf8(self.take(length)?).ok()
    }
}

impl Package {
    /// `None` when it is not a signed watch app
    pub fn read(data: Vec<u8>) -> Option<Self> {
        let trailer = data.len().checked_sub(32)?;
        if !data[trailer..].starts_with(SIGNED) {
            return None;
        }
        let signature = Reader(&data[trailer + 20..]).number(4)?;
        let mut files = Reader(&data[..data.len().checked_sub(signature)?]);
        if files.take(1)? != [0xBE] {
            return None;
        }
        let name = files.text().filter(|name| !name.is_empty())?.to_string();
        let mut version = None;
        while version.is_none() {
            let (file, folder) = (files.text()?, files.text()?);
            let length = files.number(8)?;
            let content = files.take(length)?;
            if file == "config.json" && folder.is_empty() {
                let config: Value = serde_json::from_slice(content).ok()?;
                version = Some(config["app"]["version"]["name"].as_str().unwrap_or_default().to_string());
            }
        }
        Some(Package { name, version: version?, data })
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Installed {
    pub package: String,
    pub name: String,
    pub version: String,
}

/// What is uploaded. A map is too large to have in memory.
enum Source {
    Bytes(Vec<u8>),
    File(File),
}

impl Source {
    /// Less than asked for at the end, or when the file cannot be read
    fn part(&self, start: usize, end: usize) -> Vec<u8> {
        match self {
            Source::Bytes(bytes) => bytes[start..end].to_vec(),
            Source::File(file) => {
                let mut part = Vec::with_capacity(end - start);
                let mut file = file;
                if file.seek(SeekFrom::Start(start as u64)).is_ok() {
                    let _ = file.take((end - start) as u64).read_to_end(&mut part);
                }
                part
            }
        }
    }
}

/// A file on its way to the watch
pub struct Upload {
    data: Source,
    size: usize,
    id: u8,
    unit: usize,
    pub encrypted: bool,
}

impl Upload {
    pub fn new(data: Vec<u8>) -> Self {
        Upload { size: data.len(), data: Source::Bytes(data), id: 0, unit: 0, encrypted: true }
    }

    pub fn open(path: &str) -> std::io::Result<Self> {
        let file = File::open(path)?;
        let size = file.metadata()?.len() as usize;
        Ok(Upload { size, data: Source::File(file), id: 0, unit: 0, encrypted: true })
    }

    /// The first bytes of it
    pub fn beginning(&self, size: usize) -> Vec<u8> {
        self.data.part(0, size.min(self.size))
    }

    pub fn size(&self) -> usize {
        self.size
    }

    pub fn hash(&mut self, asked: &Tlv) -> Tlv {
        self.id = asked.value(0x01).and_then(|id| id.first().copied()).unwrap_or(0);
        Tlv::new().with(0x01, [self.id]).with(0x03, self.fingerprint())
    }

    fn fingerprint(&self) -> [u8; 32] {
        const STEP: usize = 1 << 20;
        let parts = (0..self.size).step_by(STEP).map(|start| self.data.part(start, (start + STEP).min(self.size)));
        sha256_of(parts)
    }

    pub fn consult(&mut self, terms: &Tlv) -> Tlv {
        self.unit = terms.int(0x05).unwrap_or(0) as usize;
        self.encrypted = terms.int(0x09) != Some(1);
        let answer = self.received();
        if self.encrypted { answer } else { answer.with(0x09, [0x01]) }
    }

    pub fn received(&self) -> Tlv {
        Tlv::new().with(0x7F, (SUCCESS as u32).to_be_bytes()).with(0x01, [self.id])
    }

    /// The units of the piece asked for, `file number | counter | offset | data`, and the percentage sent after it
    pub fn chunk(&self, asked: &Tlv) -> Option<(Vec<Vec<u8>>, u64)> {
        let start = usize::try_from(asked.int(0x02)?).ok()?;
        let end = start.saturating_add(usize::try_from(asked.int(0x03)?).ok()?).min(self.size);
        if self.unit == 0 || start >= end {
            return None;
        }
        let part = self.data.part(start, end);
        if part.len() < end - start {
            return None;
        }
        let unit = |(index, data): (usize, &[u8])| {
            let offset = (start + index * self.unit) as u32;
            [&[self.id, index as u8][..], &offset.to_be_bytes(), data].concat()
        };
        let units = part.chunks(self.unit).enumerate().map(unit).collect();
        Some((units, end as u64 * 100 / self.size as u64))
    }
}

/// An app on its way to the watch
pub struct Install {
    pub name: String,
    pub version: String,
    pub upload: Upload,
    /// How far the watch says its installer got
    pub percent: Option<u64>,
}

impl Install {
    pub fn new(Package { name, version, data }: Package) -> Self {
        Install { name, version, upload: Upload::new(data), percent: None }
    }

    pub fn file_request(&self) -> Tlv {
        Tlv::new()
            .with(0x01, format!("{}_INSTALL", self.name))
            .with(0x02, (self.upload.size() as u32).to_be_bytes())
            .with(0x03, [APP_FILE])
    }

    /// The watch's installer checks the signature before it says 50 %, and the contents after that
    pub fn why_refused(&self) -> String {
        let why = match self.percent {
            Some(50..) => {
                "The signature was fine, the contents were not. Usually this version, or a newer one, is already on the watch."
            }
            _ => "It stopped at the signature. Usually the app was not signed for this watch, or the certificate has expired.",
        };
        format!("The watch refused the app. {why}")
    }
}

pub fn explain_upload(code: u64) -> String {
    match code {
        140_004 => "There is too much on the watch. Remove something first.".into(),
        140_008 => "This file is already on the watch.".into(),
        140_009 => "There is no space left on the watch.".into(),
        _ => format!("The watch refused the file (code {code})."),
    }
}

pub fn list_request() -> Tlv {
    Tlv::new().with(0x81, [])
}

pub fn remove_request(package: &str) -> Tlv {
    Tlv::new().with(0x01, [0x01]).with(0x02, package.as_bytes())
}

/// `81 { 82 { 03 package, 04 version, 06 name } ... }`, or `None` when the reply is something else
pub fn list(reply: &Tlv) -> Option<Vec<Installed>> {
    let all = reply.nested(0x81)?;
    let apps = all.items.iter().filter(|(tag, _)| *tag == 0x82).filter_map(|(_, app)| Tlv::parse(app).ok());
    let text = |app: &Tlv, tag| String::from_utf8_lossy(app.value(tag).unwrap_or_default()).into_owned();
    Some(apps.map(|app| Installed { package: text(&app, 0x03), name: text(&app, 0x06), version: text(&app, 0x04) }).collect())
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// A package with one other file before `config.json`
    pub fn package() -> Vec<u8> {
        let text = |text: &str| [&(text.len() as u32).to_be_bytes()[..], text.as_bytes()].concat();
        let file = |name: &str, folder: &str, content: &[u8]| {
            [text(name), text(folder), (content.len() as u64).to_be_bytes().to_vec(), content.to_vec()].concat()
        };
        let signature = [&[7; 100][..], SIGNED, b"1000", &132u32.to_be_bytes(), &[0; 8]].concat();
        let config = br#"{"app":{"version":{"name":"0.1.10","code":10}}}"#;
        [
            vec![0xBE],
            text("com.stickyshoes.water"),
            file("app.js", "assets", &[1; 5000]),
            file("config.json", "", config),
            signature,
        ]
        .concat()
    }

    #[test]
    fn reads_the_name_and_version() {
        let read = Package::read(package()).unwrap();
        assert_eq!((read.name.as_str(), read.version.as_str()), ("com.stickyshoes.water", "0.1.10"));
    }

    #[test]
    fn refuses_what_is_not_a_signed_app() {
        let whole = package();
        assert_eq!(Package::read(Vec::new()), None);
        assert_eq!(Package::read(whole[..whole.len() - 1].to_vec()), None);
        assert_eq!(Package::read(vec![0xBE; 5000]), None);
        // A length that points far outside the file
        let mut damaged = whole;
        damaged[1..5].fill(0xFF);
        assert_eq!(Package::read(damaged), None);
    }

    /// A package from Huawei's signing tool: `STICKY_BIN=path cargo test -- --ignored`
    #[test]
    #[ignore = "needs a signed app"]
    fn reads_a_real_package() {
        let read = Package::read(std::fs::read(std::env::var("STICKY_BIN").unwrap()).unwrap()).unwrap();
        println!("{} {}", read.name, read.version);
        assert!(!read.version.is_empty());
    }
}
