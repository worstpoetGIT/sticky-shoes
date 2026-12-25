//! Makes a street map for the watch out of pieces of the world map (vector tiles in the OpenMapTiles layout, zoom 14).
//!
//! The file format and the numbers of the styles are known from HDataResearch by Me7c7 (MIT). Buildings are left out:
//! they are most of the size, and not needed on a walk.

use std::collections::{BTreeMap, HashMap};

/// The pieces that come in
pub const SOURCE: u32 = 14;
/// The zooms in the file, and how many zooms each is shown at
const KEPT: [(u32, u32); 4] = [(10, 2), (12, 2), (14, 2), (16, 4)];

const HEADER: usize = 0x440;
const NOTHING: u32 = 2;
const ALL_SEA: u32 = 1;
const LARGEST_BODY: usize = 0x32000;
const LABELS: u16 = 59_999;
/// Of the watch's text in English, which it falls back to
const ENGLISH: u8 = 3;
const FLAT: u16 = 361;

const FILL_GRID: f64 = 4096.0;
const LINE_GRID: f64 = 1024.0;
/// A pixel, as a part of a tile
const PIXEL: f64 = 1.0 / 256.0;
const MOST_CORNERS: usize = 168;
const MOST_POINTS: usize = 255;

const SEA: u32 = 100_000;
const WATER: u32 = 100_001;
const STREET_NAME: u32 = 999_999;

type Spot = (f64, f64);

/// Protocol buffers, as far as a map needs them
struct Wire<'a>(&'a [u8]);

enum Value<'a> {
    Number(u64),
    Bytes(&'a [u8]),
}

impl<'a> Wire<'a> {
    fn number(&mut self) -> Option<u64> {
        let mut value = 0u64;
        for shift in (0..64).step_by(7) {
            let (&byte, rest) = self.0.split_first()?;
            self.0 = rest;
            value |= u64::from(byte & 0x7F) << shift;
            if byte < 0x80 {
                return Some(value);
            }
        }
        None
    }

    fn take(&mut self, length: usize) -> Option<&'a [u8]> {
        let (taken, rest) = self.0.split_at_checked(length)?;
        self.0 = rest;
        Some(taken)
    }
}

impl<'a> Iterator for Wire<'a> {
    type Item = (u64, Value<'a>);

    fn next(&mut self) -> Option<Self::Item> {
        let key = self.number()?;
        let value = match key & 7 {
            0 => Value::Number(self.number()?),
            1 => Value::Bytes(self.take(8)?),
            2 => {
                let length = usize::try_from(self.number()?).ok()?;
                Value::Bytes(self.take(length)?)
            }
            5 => Value::Bytes(self.take(4)?),
            _ => return None,
        };
        Some((key >> 3, value))
    }
}

fn numbers(bytes: &[u8]) -> Vec<u64> {
    let mut wire = Wire(bytes);
    std::iter::from_fn(|| wire.number()).collect()
}

#[derive(Default)]
struct Layer<'a> {
    name: &'a str,
    keys: Vec<&'a str>,
    /// Text only, and numbers and yes as "1": nothing else is looked at
    values: Vec<&'a str>,
    features: Vec<&'a [u8]>,
    extent: f64,
}

fn layer(bytes: &[u8]) -> Layer<'_> {
    let text = |bytes| std::str::from_utf8(bytes).unwrap_or_default();
    let mut layer = Layer { extent: 4096.0, ..Layer::default() };
    for (field, value) in Wire(bytes) {
        match (field, value) {
            (1, Value::Bytes(name)) => layer.name = text(name),
            (2, Value::Bytes(feature)) => layer.features.push(feature),
            (3, Value::Bytes(key)) => layer.keys.push(text(key)),
            (4, Value::Bytes(value)) => layer.values.push(match Wire(value).next() {
                Some((1, Value::Bytes(value))) => text(value),
                Some((_, Value::Number(0))) => "",
                _ => "1",
            }),
            (5, Value::Number(extent)) if extent > 0 => layer.extent = extent as f64,
            _ => {}
        }
    }
    layer
}

/// Lines and rings in parts of the piece, 0 to 1. Closed rings end where they began.
fn shapes(commands: &[u64], extent: f64) -> Vec<Vec<Spot>> {
    let (mut x, mut y, mut at) = (0i64, 0i64, 0);
    let mut parts: Vec<Vec<Spot>> = Vec::new();
    let step = |number: u64| (number >> 1) as i64 ^ -((number & 1) as i64);
    while let Some(&command) = commands.get(at) {
        at += 1;
        if command & 7 == 7 {
            if let Some(part) = parts.last_mut()
                && let Some(&first) = part.first()
            {
                part.push(first);
            }
            continue;
        }
        for _ in 0..command >> 3 {
            let (Some(&east), Some(&south)) = (commands.get(at), commands.get(at + 1)) else { return parts };
            at += 2;
            (x, y) = (x.saturating_add(step(east)), y.saturating_add(step(south)));
            let spot = (x as f64 / extent, y as f64 / extent);
            match parts.last_mut() {
                Some(part) if command & 7 != 1 => part.push(spot),
                _ => parts.push(vec![spot]),
            }
        }
    }
    parts
}

fn area(ring: &[Spot]) -> f64 {
    ring.windows(2).map(|pair| pair[0].0 * pair[1].1 - pair[1].0 * pair[0].1).sum()
}

fn off_line(spot: Spot, a: Spot, b: Spot) -> f64 {
    let (x, y) = (b.0 - a.0, b.1 - a.1);
    let long = x * x + y * y;
    let share = if long == 0.0 { 0.0 } else { (((spot.0 - a.0) * x + (spot.1 - a.1) * y) / long).clamp(0.0, 1.0) };
    (spot.0 - a.0 - share * x).hypot(spot.1 - a.1 - share * y)
}

/// Without the points that change nothing to the eye
pub(crate) fn simple(line: &[Spot], off: f64) -> Vec<Spot> {
    if line.len() < 3 {
        return line.to_vec();
    }
    let mut keep = vec![false; line.len()];
    (keep[0], keep[line.len() - 1]) = (true, true);
    let mut open = vec![(0, line.len() - 1)];
    while let Some((from, to)) = open.pop() {
        let far = (from + 1..to).map(|at| (at, off_line(line[at], line[from], line[to]))).max_by(|a, b| a.1.total_cmp(&b.1));
        if let Some((at, distance)) = far.filter(|far| far.1 > off) {
            keep[at] = true;
            open.extend([(from, at), (at, to)]);
            debug_assert!(distance > 0.0);
        }
    }
    line.iter().zip(keep).filter(|(_, keep)| *keep).map(|(spot, _)| *spot).collect()
}

/// The part of an open ring inside a square of one tile, open again
fn ring_in(ring: &[Spot], x: f64, y: f64) -> Vec<Spot> {
    let mut ring = ring.to_vec();
    for (upright, limit, sign) in [(true, x, 1.0), (true, x + 1.0, -1.0), (false, y, 1.0), (false, y + 1.0, -1.0)] {
        let depth = |spot: Spot| (if upright { spot.0 } else { spot.1 } - limit) * sign;
        let mut cut = Vec::with_capacity(ring.len() + 4);
        for (at, &a) in ring.iter().enumerate() {
            let b = ring[(at + 1) % ring.len()];
            let (inside, next) = (depth(a), depth(b));
            if inside >= 0.0 {
                cut.push(a);
            }
            if (inside >= 0.0) != (next >= 0.0) {
                let share = inside / (inside - next);
                cut.push((a.0 + (b.0 - a.0) * share, a.1 + (b.1 - a.1) * share));
            }
        }
        ring = cut;
    }
    ring
}

/// The parts of a line inside a square of one tile
pub(crate) fn line_in(line: &[Spot], x: f64, y: f64) -> Vec<Vec<Spot>> {
    let mut parts: Vec<Vec<Spot>> = Vec::new();
    let mut going = false;
    for pair in line.windows(2) {
        let (a, b) = (pair[0], pair[1]);
        let (east, south) = (b.0 - a.0, b.1 - a.1);
        let (mut from, mut to) = (0.0f64, 1.0f64);
        for (step, room) in [(-east, a.0 - x), (east, x + 1.0 - a.0), (-south, a.1 - y), (south, y + 1.0 - a.1)] {
            if step == 0.0 {
                if room < 0.0 {
                    from = 2.0;
                }
            } else if step < 0.0 {
                from = from.max(room / step);
            } else {
                to = to.min(room / step);
            }
        }
        if from > to {
            going = false;
            continue;
        }
        let at = |share: f64| (a.0 + east * share, a.1 + south * share);
        match parts.last_mut() {
            Some(part) if going && from == 0.0 => part.push(at(to)),
            _ => parts.push(vec![at(from), at(to)]),
        }
        going = to == 1.0;
    }
    parts
}

/// The watch knows no holes. An island is left out of the water over a cut of no width.
fn without_holes(outer: &[Spot], holes: &[Vec<Spot>]) -> Vec<Spot> {
    let mut ring = outer.to_vec();
    for hole in holes {
        let near = |a: Spot, b: Spot| (a.0 - b.0).powi(2) + (a.1 - b.1).powi(2);
        let pairs = (0..ring.len()).flat_map(|at| (0..hole.len() - 1).map(move |inner| (at, inner)));
        let Some((at, inner)) = pairs.min_by(|a, b| near(ring[a.0], hole[a.1]).total_cmp(&near(ring[b.0], hole[b.1]))) else { continue };
        let around = hole[inner..hole.len() - 1].iter().chain(&hole[..=inner]).copied();
        let cut: Vec<Spot> = around.chain([ring[at]]).collect();
        ring.splice(at + 1..at + 1, cut);
    }
    ring
}

/// The streets of one piece, for the map of a session. The larger the lower the number, latitude and longitude.
pub fn streets_of(x: u32, y: u32, bytes: &[u8]) -> Vec<(u8, Vec<[f64; 2]>)> {
    let mut found = Vec::new();
    for (field, value) in Wire(bytes) {
        let (3, Value::Bytes(bytes)) = (field, value) else { continue };
        let layer = layer(bytes);
        if layer.name != "transportation" {
            continue;
        }
        for feature in &layer.features {
            let (mut tags, mut commands) = (Vec::new(), Vec::new());
            for (field, value) in Wire(feature) {
                match (field, value) {
                    (2, Value::Bytes(bytes)) => tags = numbers(bytes),
                    (4, Value::Bytes(bytes)) => commands = numbers(bytes),
                    _ => {}
                }
            }
            let tag = |name: &str| {
                let pair = tags.as_chunks::<2>().0.iter().find(|pair| layer.keys.get(pair[0] as usize) == Some(&name));
                pair.and_then(|pair| layer.values.get(pair[1] as usize)).copied().unwrap_or_default()
            };
            let rank = match tag("class") {
                "motorway" | "trunk" | "primary" => 0,
                "secondary" | "tertiary" => 1,
                "minor" => 2,
                "path" if !matches!(tag("subclass"), "corridor" | "platform") => 3,
                "track" => 3,
                _ => continue,
            };
            let all = f64::from(1u32 << SOURCE);
            for line in shapes(&commands, layer.extent).iter().flat_map(|line| line_in(line, 0.0, 0.0)) {
                let place = |spot: &Spot| {
                    let down = std::f64::consts::PI * (1.0 - 2.0 * (f64::from(y) + spot.1) / all);
                    [down.sinh().atan().to_degrees(), (f64::from(x) + spot.0) / all * 360.0 - 180.0]
                };
                found.push((rank, simple(&line, PIXEL / 4.0).iter().map(place).collect()));
            }
        }
    }
    found
}

/// First and last zoom at which it is shown
type Seen = (u32, u32);

enum Look {
    Fill(u32, Seen),
    Line(u32, Seen),
    /// Along the line
    StreetName(Seen),
    /// How much it matters: lower comes first
    Name(u32, Seen, u8),
}

/// Number of the style, that of its tunnel, and when it is seen
fn road(class: &str, sub: &str, ramp: bool) -> Option<(u32, u32, Seen)> {
    Some(match (class, ramp) {
        ("motorway", false) => (200_000, 200_003, (10, 19)),
        ("motorway", true) => (200_002, 200_004, (12, 19)),
        ("trunk", false) => (200_100, 200_103, (10, 19)),
        ("trunk", true) => (200_101, 200_107, (12, 19)),
        ("primary", false) => (200_200, 200_203, (10, 19)),
        ("primary", true) => (200_201, 200_207, (14, 19)),
        ("secondary", false) => (200_300, 200_303, (11, 19)),
        ("secondary", true) => (200_301, 200_307, (14, 19)),
        ("tertiary", false) => (200_500, 200_502, (12, 19)),
        ("tertiary", true) => (200_501, 200_507, (15, 19)),
        ("minor", _) => (200_700, 200_702, (14, 19)),
        ("service" | "track" | "busway" | "raceway", _) => (200_700, 200_702, (15, 19)),
        ("path", _) if !matches!(sub, "corridor" | "platform") => (200_800, 200_801, (15, 19)),
        _ => return None,
    })
}

fn look(layer: &str, tag: impl Fn(&str) -> &'static str) -> Option<Look> {
    let (class, sub) = (tag("class"), tag("subclass"));
    let always = (10, 19);
    Some(match layer {
        "water" => Look::Fill(if class == "ocean" { SEA } else { WATER }, always),
        "waterway" => Look::Line(201_014, if matches!(class, "river" | "canal") { always } else { (15, 19) }),
        "park" => Look::Fill(100_008, always),
        "landcover" | "landuse" => match (class, sub) {
            (_, "park") => Look::Fill(100_008, always),
            (_, "garden") => Look::Fill(100_009, (15, 19)),
            ("wood", _) => Look::Fill(100_011, always),
            ("grass" | "farmland", _) => Look::Fill(100_010, (14, 19)),
            ("sand", _) => Look::Fill(100_004, (11, 19)),
            ("rock", _) => Look::Fill(100_012, (14, 19)),
            ("pitch", _) => Look::Fill(110_031, (15, 19)),
            ("playground", _) => Look::Fill(110_032, (16, 19)),
            ("hospital", _) => Look::Fill(110_009, (14, 19)),
            ("school" | "college" | "university", _) => Look::Fill(110_010, (14, 19)),
            ("industrial", _) => Look::Fill(110_014, (12, 19)),
            _ => return None,
        },
        "aeroway" if matches!(class, "runway" | "taxiway") => Look::Fill(110_001, (12, 19)),
        "transportation" => match class {
            "rail" | "transit" if tag("service").is_empty() && tag("brunnel") != "tunnel" => Look::Line(202_000, (12, 19)),
            "ferry" => Look::Line(201_000, (12, 19)),
            _ => {
                let (open, tunnel, seen) = road(class, sub, !tag("ramp").is_empty())?;
                Look::Line(if tag("brunnel") == "tunnel" { tunnel } else { open }, seen)
            }
        },
        "transportation_name" => {
            let (.., (from, to)) = road(class, sub, false)?;
            Look::StreetName((from.max(13), to))
        }
        "place" => match class {
            "city" => Look::Name(306_026, (10, 16), 1),
            "town" => Look::Name(306_026, (10, 16), 2),
            "village" => Look::Name(306_026, (12, 16), 3),
            "suburb" => Look::Name(306_030, (13, 16), 4),
            "hamlet" => Look::Name(306_026, (14, 16), 5),
            "neighbourhood" | "quarter" => Look::Name(306_030, (15, 18), 6),
            _ => return None,
        },
        "water_name" => Look::Name(300_001, (12, 19), 4),
        "mountain_peak" => Look::Name(306_028, (15, 19), 3),
        "poi" => match (class, sub) {
            ("railway", "station" | "subway") => Look::Name(450_003, (13, 19), 7),
            ("railway", "tram_stop") => Look::Name(450_008, (17, 19), 9),
            ("hospital", "hospital") => Look::Name(550_000, (15, 19), 8),
            ("toilets", _) => Look::Name(400_005, (17, 19), 10),
            ("park", "park") => Look::Name(700_000, (15, 19), 8),
            _ => return None,
        },
        _ => return None,
    })
}

struct Drawn {
    zooms: u8,
    points: Vec<(u16, u16)>,
}

struct Text {
    matters: u8,
    style: u32,
    zooms: u8,
    turn: u16,
    at: (u16, u16),
    name: String,
}

/// One tile of the file while it is made
#[derive(Default)]
struct Tile {
    fills: BTreeMap<(bool, u32), Vec<Drawn>>,
    lines: BTreeMap<u32, Vec<Drawn>>,
    texts: Vec<Text>,
}

fn style(number: u32, out: &mut Vec<u8>) {
    let text = format!(",{number}:1,\0");
    out.push(text.len() as u8);
    out.extend(text.as_bytes());
}

fn drawn(all: &[Drawn], out: &mut Vec<u8>) {
    let mut inside = Vec::new();
    for Drawn { zooms, points } in all {
        let (xs, ys) = (points.iter().map(|point| point.0), points.iter().map(|point| point.1));
        let box_ = [xs.clone().min(), ys.clone().max(), xs.max(), ys.min()].map(|edge| (edge.unwrap_or(0) / 32) as u8);
        inside.extend(((6 + 4 * points.len()) as u16).to_le_bytes());
        inside.push(*zooms);
        inside.extend(box_);
        inside.push(points.len() as u8);
        points.iter().for_each(|(x, y)| inside.extend([x.to_le_bytes(), y.to_le_bytes()].concat()));
    }
    out.extend((inside.len() as u32).to_le_bytes());
    out.extend(inside);
}

impl Tile {
    /// Reserves reach far into the sea, and would paint it green
    fn dry(&mut self) {
        let sides = |point: &(u16, u16)| [point.0, point.1].iter().all(|&side| side == 0 || side == FILL_GRID as u16);
        let sea = |all: &Vec<Drawn>| all.iter().any(|one| one.points.len() == 5 && one.points.iter().all(sides));
        if self.fills.get(&(true, SEA)).is_some_and(sea) {
            self.fills.retain(|key, _| key.1 == SEA);
        }
    }

    /// All of it is sea, and nothing else is there
    fn is_sea(&self) -> bool {
        let sides = |point: &(u16, u16)| [point.0, point.1].iter().all(|&side| side == 0 || side == FILL_GRID as u16);
        self.lines.is_empty()
            && self.texts.is_empty()
            && self.fills.len() == 1
            && self.fills.get(&(true, SEA)).is_some_and(|all| all.len() == 1 && all[0].points.len() == 5 && all[0].points.iter().all(sides))
    }

    fn is_empty(&self) -> bool {
        self.fills.is_empty() && self.lines.is_empty() && self.texts.is_empty()
    }

    fn body(mut self, z: u32, x: u32, y: u32) -> Vec<u8> {
        let mut fills = Vec::new();
        for ((_, number), all) in &self.fills {
            style(*number, &mut fills);
            drawn(all, &mut fills);
        }
        let mut lines = Vec::new();
        for (number, all) in &self.lines {
            style(*number, &mut lines);
            drawn(all, &mut lines);
        }
        let mut texts = LABELS.to_le_bytes().to_vec();
        self.texts.sort_by_key(|text| text.matters);
        for text in &self.texts {
            let mut entry = vec![text.zooms];
            style(text.style, &mut entry);
            [text.turn, text.at.0, text.at.1].iter().for_each(|number| entry.extend(number.to_le_bytes()));
            entry.extend([text.name.len() as u8 + 1, ENGLISH]);
            entry.extend(text.name.as_bytes());
            entry.extend([0, 0]);
            if texts.len() + entry.len() + 4 > usize::from(u16::MAX) {
                break;
            }
            texts.extend((entry.len() as u16).to_le_bytes());
            texts.extend(entry);
        }
        let texts = if self.texts.is_empty() { Vec::new() } else { [&(texts.len() as u16).to_le_bytes()[..], &texts].concat() };
        let mut body: Vec<u8> = [x, y, z].map(u32::to_le_bytes).concat();
        for part in [fills, lines, texts] {
            body.extend((part.len() as u32).to_le_bytes());
            body.extend(part);
        }
        body
    }
}

enum Done {
    Sea,
    Body(Vec<u8>),
}

/// A map on its way: piece after piece, then `finish`
pub struct Streets {
    name: String,
    /// First and last piece that belongs to it
    from: (u32, u32),
    to: (u32, u32),
    /// Of the coarse zooms, to which more than one piece adds
    open: BTreeMap<(u32, u32, u32), Tile>,
    done: BTreeMap<(u32, u32, u32), Done>,
    /// Where each street is named already, by zoom
    named: HashMap<(u32, String), Vec<Spot>>,
}

impl Streets {
    pub fn new(name: &str, from: (u32, u32), to: (u32, u32)) -> Self {
        Streets { name: name.to_string(), from, to, open: BTreeMap::new(), done: BTreeMap::new(), named: HashMap::new() }
    }

    /// False when it is no piece of a map, or of another place
    pub fn piece(&mut self, x: u32, y: u32, bytes: &[u8]) -> bool {
        let here = (self.from.0..=self.to.0).contains(&x) && (self.from.1..=self.to.1).contains(&y);
        if !here || bytes.starts_with(&[0x1F, 0x8B]) {
            return false;
        }
        let mut layers = 0;
        for (field, value) in Wire(bytes) {
            if let (3, Value::Bytes(bytes)) = (field, value) {
                layers += 1;
                self.layer(x, y, &layer(bytes));
            }
        }
        // These are complete now
        for z in [14, 16] {
            let closed: Vec<_> = self.open.keys().filter(|key| key.0 == z).copied().collect();
            closed.into_iter().for_each(|key| self.close(key));
        }
        layers > 0 || bytes.is_empty()
    }

    fn close(&mut self, key: (u32, u32, u32)) {
        let Some(mut tile) = self.open.remove(&key).filter(|tile| !tile.is_empty()) else { return };
        tile.dry();
        let done = if tile.is_sea() { Done::Sea } else { Done::Body(tile.body(key.0, key.1, key.2)) };
        if matches!(&done, Done::Body(body) if body.len() > LARGEST_BODY) {
            return; // the watch would not take it
        }
        self.done.insert(key, done);
    }

    fn layer(&mut self, x: u32, y: u32, layer: &Layer) {
        for feature in &layer.features {
            let (mut tags, mut kind, mut commands) = (Vec::new(), 0, Vec::new());
            for (field, value) in Wire(feature) {
                match (field, value) {
                    (2, Value::Bytes(bytes)) => tags = numbers(bytes),
                    (3, Value::Number(number)) => kind = number,
                    (4, Value::Bytes(bytes)) => commands = numbers(bytes),
                    _ => {}
                }
            }
            let tag = |name: &str| {
                let pair = tags.as_chunks::<2>().0.iter().find(|pair| layer.keys.get(pair[0] as usize) == Some(&name));
                pair.and_then(|pair| layer.values.get(pair[1] as usize)).copied().unwrap_or_default()
            };
            let known = |name: &str| {
                const WORDS: [&str; 64] = [
                    "ocean", "river", "canal", "park", "garden", "wood", "grass", "farmland", "sand", "rock", "pitch", "playground",
                    "hospital", "school", "college", "university", "industrial", "runway", "taxiway", "rail", "transit", "ferry",
                    "tunnel", "motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service", "track", "busway",
                    "raceway", "path", "corridor", "platform", "city", "town", "village", "suburb", "hamlet", "neighbourhood",
                    "quarter", "railway", "station", "subway", "tram_stop", "toilets", "1", "", "", "", "", "", "", "", "", "", "",
                    "", "", "", "", "",
                ];
                let value = tag(name);
                WORDS.iter().find(|word| **word == value).copied().unwrap_or(if value.is_empty() { "" } else { "?" })
            };
            let Some(look) = look(layer.name, known) else { continue };
            let parts: Vec<Vec<Spot>> = shapes(&commands, layer.extent);
            let name = || {
                let names = ["name:en", "name_en", "name:latin", "name"].map(&tag);
                let mut name = names.into_iter().find(|name| !name.trim().is_empty()).unwrap_or_default().trim().to_string();
                while name.len() > 60 {
                    name.pop();
                }
                name
            };
            match (look, kind) {
                (Look::Fill(number, seen), 3) => {
                    let mut shapes: Vec<(Vec<Spot>, Vec<Vec<Spot>>)> = Vec::new();
                    for ring in parts.into_iter().filter(|ring| ring.len() > 3) {
                        match shapes.last_mut() {
                            Some((_, holes)) if area(&ring) < 0.0 => holes.push(ring),
                            _ => shapes.push((ring, Vec::new())),
                        }
                    }
                    for (outer, holes) in shapes {
                        self.fill(x, y, number, seen, &without_holes(&outer, &holes));
                    }
                }
                (Look::Line(number, seen), 2) => parts.iter().for_each(|line| self.line(x, y, number, seen, line)),
                (Look::StreetName(seen), 2) => {
                    let name = name();
                    if !name.is_empty() {
                        parts.iter().for_each(|line| self.street(x, y, seen, line, &name));
                    }
                }
                (Look::Name(number, seen, matters), 1) => {
                    let (name, spot) = (name(), parts.first().and_then(|part| part.first()));
                    if let Some(&spot) = spot.filter(|_| !name.is_empty()) {
                        self.text(x, y, number, seen, matters, spot, FLAT, &name);
                    }
                }
                _ => {}
            }
        }
    }

    /// For every zoom in the file at which it is seen: which, how, and how much larger or smaller its tiles are
    fn zooms(seen: Seen) -> impl Iterator<Item = (u32, u8, f64)> {
        KEPT.into_iter().filter_map(move |(z, many)| {
            let zooms = (0..many).filter(|step| (seen.0..=seen.1).contains(&(z + step))).fold(0, |zooms, step| zooms | 1 << step);
            (zooms > 0).then(|| (z, zooms, 2f64.powi(z as i32 - SOURCE as i32)))
        })
    }

    /// The tiles of a zoom under a shape that lies in this piece
    fn under(x: u32, y: u32, scale: f64, shape: &[Spot]) -> Vec<(u32, u32)> {
        let reach = |values: &mut dyn Iterator<Item = f64>, first: u32| {
            let (low, high) = values.fold((f64::MAX, f64::MIN), |(low, high), value| (low.min(value), high.max(value)));
            // Only inside this piece: what sticks out is in the next one as well
            let (first, last) = (f64::from(first) * scale, (f64::from(first) + 1.0) * scale);
            (low.max(first).floor() as u32, (high.min(last) - 1e-9).max(low.max(first)).floor() as u32)
        };
        let (west, east) = reach(&mut shape.iter().map(|spot| spot.0), x);
        let (north, south) = reach(&mut shape.iter().map(|spot| spot.1), y);
        (north..=south).flat_map(|down| (west..=east).map(move |across| (across, down))).collect()
    }

    fn placed(x: u32, y: u32, scale: f64, shape: &[Spot]) -> Vec<Spot> {
        shape.iter().map(|spot| ((f64::from(x) + spot.0) * scale, (f64::from(y) + spot.1) * scale)).collect()
    }

    /// In the numbers of the file, which count from the bottom
    fn on_grid(shape: &[Spot], tile: (u32, u32), grid: f64, step: f64) -> Vec<(u16, u16)> {
        let whole = |part: f64| ((part * grid / step).round() * step).clamp(0.0, grid) as u16;
        let mut points: Vec<_> =
            shape.iter().map(|spot| (whole(spot.0 - f64::from(tile.0)), whole(1.0 - (spot.1 - f64::from(tile.1))))).collect();
        points.dedup();
        points
    }

    fn fill(&mut self, x: u32, y: u32, number: u32, seen: Seen, ring: &[Spot]) {
        // Cut at the edge of the piece first, or the next one draws a strip of it again
        let mut ring = ring_in(&ring[..ring.len().saturating_sub(1)], 0.0, 0.0);
        let Some(&first) = ring.first().filter(|_| ring.len() > 2) else { return };
        ring.push(first);
        for (z, zooms, scale) in Self::zooms(seen) {
            let whole = Self::placed(x, y, scale, &ring);
            // From the furthest corner, or a ring is taken for a line without width
            let far = (0..whole.len()).max_by(|&a, &b| {
                let distance = |at: usize| (whole[at].0 - whole[0].0).hypot(whole[at].1 - whole[0].1);
                distance(a).total_cmp(&distance(b))
            });
            let Some(far) = far.filter(|&far| far > 0) else { continue };
            let mut ring = simple(&whole[..=far], PIXEL / 2.0);
            ring.extend(simple(&whole[far..], PIXEL / 2.0).into_iter().skip(1));
            ring.pop();
            for tile in Self::under(x, y, scale, &ring) {
                let mut points = Self::on_grid(&ring_in(&ring, f64::from(tile.0), f64::from(tile.1)), tile, FILL_GRID, 4.0);
                if points.first() == points.last() {
                    points.pop();
                }
                let mut off = PIXEL * FILL_GRID;
                while points.len() > MOST_CORNERS {
                    let line: Vec<Spot> = points.iter().map(|point| (point.0.into(), point.1.into())).collect();
                    points = simple(&line, off).iter().map(|spot| (spot.0 as u16, spot.1 as u16)).collect();
                    off *= 1.5;
                }
                if points.len() < 3 {
                    continue;
                }
                points.push(points[0]);
                // Water over the land, as the watch wants it
                let fills = &mut self.open.entry((z, tile.0, tile.1)).or_default().fills;
                fills.entry((matches!(number, SEA | WATER), number)).or_default().push(Drawn { zooms, points });
            }
        }
    }

    fn line(&mut self, x: u32, y: u32, number: u32, seen: Seen, line: &[Spot]) {
        for line in line_in(line, 0.0, 0.0) {
            for (z, zooms, scale) in Self::zooms(seen) {
                let line = simple(&Self::placed(x, y, scale, &line), PIXEL / 2.0);
                for tile in Self::under(x, y, scale, &line) {
                    for part in line_in(&line, f64::from(tile.0), f64::from(tile.1)) {
                        let points = Self::on_grid(&part, tile, LINE_GRID, 1.0);
                        let lines = &mut self.open.entry((z, tile.0, tile.1)).or_default().lines;
                        let mut from = 0;
                        while from + 1 < points.len() {
                            let to = points.len().min(from + MOST_POINTS);
                            lines.entry(number).or_default().push(Drawn { zooms, points: points[from..to].to_vec() });
                            from = to - 1;
                        }
                    }
                }
            }
        }
    }

    /// In the middle of each part that is long enough, and not again close by
    fn street(&mut self, x: u32, y: u32, seen: Seen, line: &[Spot], name: &str) {
        for line in line_in(line, 0.0, 0.0) {
            for (z, zooms, scale) in Self::zooms(seen) {
                let long: f64 = line.windows(2).map(|pair| (pair[1].0 - pair[0].0).hypot(pair[1].1 - pair[0].1)).sum();
                if long * scale < 40.0 * PIXEL {
                    continue;
                }
                let mut left = long / 2.0;
                let Some(pair) = line.windows(2).find(|pair| {
                    let step = (pair[1].0 - pair[0].0).hypot(pair[1].1 - pair[0].1);
                    let here = left <= step;
                    left -= if here { 0.0 } else { step };
                    here
                }) else { continue };
                let (east, south) = (pair[1].0 - pair[0].0, pair[1].1 - pair[0].1);
                let share = left / east.hypot(south).max(f64::MIN_POSITIVE);
                let spot = (pair[0].0 + east * share, pair[0].1 + south * share);
                let there = ((f64::from(x) + spot.0) * scale, (f64::from(y) + spot.1) * scale);
                let named = self.named.entry((z, name.to_string())).or_default();
                if named.iter().any(|other| (other.0 - there.0).hypot(other.1 - there.1) < 96.0 * PIXEL) {
                    continue;
                }
                named.push(there);
                let turn = (-south).atan2(east).to_degrees().round().rem_euclid(360.0) as u16;
                self.text_at(z, zooms, STREET_NAME, 20, there, turn % 360, name);
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn text(&mut self, x: u32, y: u32, number: u32, seen: Seen, matters: u8, spot: Spot, turn: u16, name: &str) {
        if !(0.0..1.0).contains(&spot.0) || !(0.0..1.0).contains(&spot.1) {
            return;
        }
        for (z, zooms, scale) in Self::zooms(seen) {
            self.text_at(z, zooms, number, matters, ((f64::from(x) + spot.0) * scale, (f64::from(y) + spot.1) * scale), turn, name);
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn text_at(&mut self, z: u32, zooms: u8, style: u32, matters: u8, spot: Spot, turn: u16, name: &str) {
        let tile = (spot.0 as u32, spot.1 as u32);
        let at = Self::on_grid(&[spot], tile, FILL_GRID, 4.0)[0];
        let text = Text { matters, style, zooms, turn, at, name: name.to_string() };
        self.open.entry((z, tile.0, tile.1)).or_default().texts.push(text);
    }

    /// The whole file. `version`: a number that grows.
    pub fn finish(mut self, version: u32) -> Vec<u8> {
        let open: Vec<_> = self.open.keys().copied().collect();
        open.into_iter().for_each(|key| self.close(key));
        let mut file = vec![0u8; HEADER];
        let mut places = Vec::new();
        for (z, _) in KEPT {
            let scale = |number: u32, last: bool| match z.checked_sub(SOURCE) {
                Some(finer) => ((number + u32::from(last)) << finer) - u32::from(last),
                None => number >> (SOURCE - z),
            };
            let (west, north) = (scale(self.from.0, false), scale(self.from.1, false));
            let (east, south) = (scale(self.to.0, true), scale(self.to.1, true));
            let mut table = Vec::new();
            for y in north..=south {
                for x in west..=east {
                    table.push(match self.done.remove(&(z, x, y)) {
                        None => NOTHING,
                        Some(Done::Sea) => ALL_SEA,
                        Some(Done::Body(body)) => {
                            let at = file.len() as u32;
                            file.extend([0, 0, 1, 0, 0]);
                            file.extend((body.len() as u32).to_le_bytes());
                            file.extend(body);
                            at
                        }
                    });
                }
            }
            places.push((z, [west, north, east, south], table));
        }
        let index = file.len();
        let flags: u32 = places.iter().map(|(z, ..)| 1 << z).sum();
        file.extend(flags.to_le_bytes());
        let mut at = index + 4 + 24 * places.len();
        for (_, edges, table) in &places {
            edges.iter().chain(&[table.len() as u32, at as u32]).for_each(|number| file.extend(number.to_le_bytes()));
            at += 4 * table.len();
        }
        places.iter().flat_map(|(.., table)| table).for_each(|place| file.extend(place.to_le_bytes()));

        file[..6].copy_from_slice(b"offvmp");
        file[6..10].copy_from_slice(&version.to_le_bytes());
        file[10..14].copy_from_slice(&(index as u32).to_le_bytes());
        file[0x12..0x16].copy_from_slice(b" map");
        file[0x3E] = 1;
        let mut name = self.name;
        while name.len() > 510 {
            name.pop();
        }
        file[0x3F..0x3F + name.len()].copy_from_slice(name.as_bytes());
        file
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn field(number: u8, bytes: &[u8]) -> Vec<u8> {
        let mut out = vec![number << 3 | 2];
        let mut length = bytes.len();
        while length > 127 {
            out.push(length as u8 | 128);
            length >>= 7;
        }
        out.push(length as u8);
        [out, bytes.to_vec()].concat()
    }

    /// A layer with one thing in it
    fn one(name: &str, tags: &[(&str, &str)], kind: u8, commands: &[i64]) -> Vec<u8> {
        let varint = |mut number: u64| {
            let mut out = Vec::new();
            while number > 127 {
                out.push(number as u8 | 128);
                number >>= 7;
            }
            out.push(number as u8);
            out
        };
        let geometry: Vec<u8> = commands.iter().flat_map(|&number| varint(number as u64)).collect();
        let pairs: Vec<u8> = (0..tags.len() as u8).flat_map(|at| [at, at]).collect();
        let feature = [field(2, &pairs), vec![3 << 3, kind], field(4, &geometry)].concat();
        let keys = tags.iter().flat_map(|tag| field(3, tag.0.as_bytes()));
        let values = tags.iter().flat_map(|tag| field(4, &field(1, tag.1.as_bytes())));
        let all: Vec<u8> = field(1, name.as_bytes()).into_iter().chain(field(2, &feature)).chain(keys).chain(values).collect();
        field(3, &all)
    }

    fn step(value: i64) -> i64 {
        value << 1 ^ value >> 63
    }

    fn square(from: i64, to: i64) -> Vec<i64> {
        let side = to - from;
        vec![9, step(from), step(from), 26, step(side), 0, 0, step(side), step(-side), 0, 15]
    }

    /// What the file says about a tile
    fn tile(file: &[u8], z: u32, x: u32, y: u32) -> u32 {
        let number = |at: usize| u32::from_le_bytes(file[at..at + 4].try_into().unwrap());
        let index = number(10) as usize;
        let row = index + 4 + 24 * KEPT.iter().position(|kept| kept.0 == z).unwrap();
        let [west, north, east, south, count, table] = [0, 4, 8, 12, 16, 20].map(|at| number(row + at));
        assert_eq!(count, (east - west + 1) * (south - north + 1));
        assert!((west..=east).contains(&x) && (north..=south).contains(&y), "{z} {x} {y}");
        number(table as usize + 4 * ((y - north) * (east - west + 1) + x - west) as usize)
    }

    #[test]
    fn a_street_is_in_the_right_tiles() {
        // From the middle of the piece to the east, past its edge
        let line = [9, step(2048), step(2048), 10, step(2200), 0];
        let mut streets = Streets::new("Town", (8000, 5300), (8000, 5300));
        let piece = [
            one("transportation", &[("class", "minor")], 2, &line),
            one("transportation_name", &[("class", "minor"), ("name", "Main Street")], 2, &line),
        ]
        .concat();
        assert!(streets.piece(8000, 5300, &piece));
        let file = streets.finish(26_122_508);
        assert_eq!((&file[..6], &file[0x3F..0x43]), (&b"offvmp"[..], &b"Town"[..]));
        assert_eq!(tile(&file, 10, 500, 331), NOTHING, "not seen from so far away");
        for (x, y, there) in [(32002, 21202, true), (32003, 21202, true), (32001, 21202, false), (32003, 21200, false)] {
            assert_eq!(tile(&file, 16, x, y) > ALL_SEA + 1, there, "{x} {y}");
        }
        let at = tile(&file, 14, 8000, 5300) as usize;
        let body = &file[at + 9..];
        assert_eq!(body[..12], [8000u32, 5300, 14].map(u32::to_le_bytes).concat()[..]);
        assert_eq!(body[12..16], [0; 4], "nothing filled");
        // Length, `,200700:1,`, then one line: 14 bytes, zooms 14 and 15, its box and two points, from the bottom up
        assert_eq!(body[20..32], *b"\x0b,200700:1,\0");
        assert_eq!(body[36..52], [&[14, 0, 0b11, 16, 16, 32, 16, 2][..], &[0, 2, 0, 2, 0, 4, 0, 2]].concat());
        assert!(file.windows(13).any(|part| part == b"\x0c\x03Main Street"));
    }

    #[test]
    fn the_sea_costs_nothing_and_an_island_stays_dry() {
        let sea = one("water", &[("class", "ocean")], 3, &square(-64, 4160));
        let mut streets = Streets::new("Sea", (4, 4), (5, 4));
        // With a reserve over it
        assert!(streets.piece(4, 4, &[one("park", &[("class", "nature_reserve")], 3, &square(500, 3000)), sea].concat()));
        let island = [&square(-64, 4160)[..], &[9, step(1000 + 64), step(1000 - 4160), 26, 0, step(900), step(900), 0, 0, step(-900), 15]].concat();
        assert!(streets.piece(5, 4, &one("water", &[("class", "ocean")], 3, &island)));
        let file = streets.finish(1);
        assert_eq!((tile(&file, 14, 4, 4), tile(&file, 16, 16, 16)), (ALL_SEA, ALL_SEA));
        assert!(tile(&file, 14, 5, 4) > 2 && file.len() < 5000);
        let ring = without_holes(&[(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0), (0.0, 0.0)], &[vec![(0.2, 0.2), (0.2, 0.4), (0.4, 0.4), (0.4, 0.2), (0.2, 0.2)]]);
        assert!((area(&ring) / 2.0 - 0.96).abs() < 1e-9);
    }

    #[test]
    fn streets_for_the_map_of_a_session() {
        let line = [9, step(0), step(0), 10, step(4096), 0];
        let found = streets_of(8000, 5300, &one("transportation", &[("class", "minor")], 2, &line));
        assert_eq!((found.len(), found[0].0, found[0].1.len()), (1, 2, 2));
        let [[lat, west], [_, east]] = found[0].1[..] else { panic!("{found:?}") };
        assert!((west - (8000.0 / 16384.0 * 360.0 - 180.0)).abs() < 1e-9 && (east - west - 360.0 / 16384.0).abs() < 1e-9 && (53.0..54.0).contains(&lat), "{lat}");
        assert!(streets_of(1, 1, b"nonsense").is_empty());
    }

    #[test]
    fn nonsense_is_no_map() {
        let mut streets = Streets::new("x", (1, 1), (1, 1));
        assert!(!streets.piece(1, 1, b"<html>not found</html>"));
        assert!(!streets.piece(1, 1, &[0x1F, 0x8B, 8, 0]));
        assert!(!streets.piece(2, 1, &[]));
        assert!(streets.piece(1, 1, &[]), "nothing is there, as on the open sea");
        let whole = one("water", &[("class", "lake")], 3, &square(0, 4096));
        for end in 0..whole.len() {
            streets.piece(1, 1, &whole[..end]);
        }
    }

    /// `PIECES=folder with x-y files, MAP=file cargo test --release streets -- --ignored --nocapture`
    #[test]
    #[ignore = "needs pieces of a real map"]
    fn a_real_place() {
        let mut all = Vec::new();
        for entry in std::fs::read_dir(std::env::var("PIECES").unwrap()).unwrap() {
            let path = entry.unwrap().path();
            let (x, y) = path.file_name().unwrap().to_str().unwrap().split_once('-').unwrap();
            all.push((x.parse::<u32>().unwrap(), y.parse::<u32>().unwrap(), std::fs::read(&path).unwrap()));
        }
        let edge = |pick: fn(&(u32, u32, Vec<u8>)) -> u32| (all.iter().map(pick).min().unwrap(), all.iter().map(pick).max().unwrap());
        let ((west, east), (north, south)) = (edge(|one| one.0), edge(|one| one.1));
        let (start, came) = (std::time::Instant::now(), all.iter().map(|one| one.2.len()).sum::<usize>());
        let mut streets = Streets::new("Test", (west, north), (east, south));
        all.iter().for_each(|(x, y, bytes)| assert!(streets.piece(*x, *y, bytes)));
        let file = streets.finish(26_122_509);
        println!("{} pieces, {:.1} MB in, {:.1} MB out, {:?}", all.len(), came as f64 / 1e6, file.len() as f64 / 1e6, start.elapsed());
        std::fs::write(std::env::var("MAP").unwrap(), file).unwrap();
    }
}
