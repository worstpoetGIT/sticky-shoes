//! Sticky Shoes core: the Huawei watch protocol, shared by every edition of the app.
//!
//! Rust port of HuaSideload's protocol code (AGPL-3.0), itself ported from Gadgetbridge.

pub mod apps;
pub mod calibration;
pub mod course;
pub mod crypto;
pub mod faces;
pub mod ffi;
pub mod find;
pub mod files;
pub mod goals;
pub mod health;
pub mod hichain;
pub mod link;
pub mod maps;
pub mod dictionary;
pub mod moods;
pub mod music;
pub mod packet;
pub mod session;
pub mod sleep;
pub mod streets;
pub mod stress;
pub mod tlv;
pub mod trip;
pub mod lead;
pub mod water_app;
pub mod weather;
pub mod workouts;
