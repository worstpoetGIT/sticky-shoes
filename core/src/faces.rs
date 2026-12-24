//! The watch faces that are on the watch: listing them, and showing another one. Ported from Gadgetbridge (AGPL-3.0).

use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x27;
pub const LIST: u8 = 0x02;
pub const SHOW: u8 = 0x03;
pub const NAMES: u8 = 0x06;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Face {
    pub id: String,
    pub version: String,
    /// Empty when the watch does not know one
    pub name: String,
    /// The one it shows now
    pub current: bool,
    /// Came with the watch
    pub factory: bool,
}

pub fn list_request() -> Tlv {
    // 3: faces for outside China
    Tlv::new().with(0x01, []).with(0x06, [0x03])
}

pub fn list(reply: &Tlv) -> Option<Vec<Face>> {
    let all = reply.nested(0x81)?;
    let faces = all.items.iter().filter(|(tag, _)| *tag == 0x82).filter_map(|(_, face)| Tlv::parse(face).ok());
    Some(
        faces
            .filter_map(|face| {
                let kind = face.int(0x05).unwrap_or_default();
                let id = text(&face, 0x03);
                (!id.is_empty()).then(|| Face {
                    id,
                    version: text(&face, 0x04),
                    name: String::new(),
                    current: kind & 1 != 0,
                    factory: kind & 2 != 0,
                })
            })
            .collect(),
    )
}

pub fn names_request(faces: &[Face]) -> Tlv {
    let list = faces.iter().fold(Tlv::new(), |list, face| {
        list.with(0x83, Tlv::new().with(0x04, face.id.as_bytes()).serialize())
    });
    Tlv::new().with(0x01, [0x01]).with(0x82, list.serialize())
}

pub fn add_names(faces: &mut [Face], reply: &Tlv) {
    let Some(all) = reply.nested(0x82) else { return };
    for named in all.items.iter().filter(|(tag, _)| *tag == 0x83).filter_map(|(_, named)| Tlv::parse(named).ok()) {
        let id = text(&named, 0x04);
        if let Some(face) = faces.iter_mut().find(|face| face.id == id) {
            face.name = text(&named, 0x05).trim().to_string();
        }
    }
}

pub fn show_request(id: &str, version: &str) -> Tlv {
    Tlv::new().with(0x01, id.as_bytes()).with(0x02, version.as_bytes()).with(0x03, [0x01])
}

fn text(tlv: &Tlv, tag: u8) -> String {
    String::from_utf8_lossy(tlv.value(tag).unwrap_or_default()).trim_end_matches('\0').to_string()
}
