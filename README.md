# Sticky Shoes

A small fitness and water tracker: rings, steps, distance, calories, sleep and water.

- **With a watch (iPhone):** reads a Huawei Watch Fit 4 directly over Bluetooth.
- **Without a watch (iPhone and Android):** the phone counts your steps. Workouts, routes, offline maps, food, water, weather and widgets are the same.

React Native screens (TypeScript), a Rust core for the watch and a Rust server for the data.

**Status:** the watch edition for iPhone. Pairing and reading the day work with a real Watch Fit 4. Sending goals,
reading sleep and workouts, and sharing water with the watch app are written and tested against a simulated watch,
not yet confirmed on a real one. The app syncs when it is opened or closed and asks iOS to wake it about every 20 minutes, which is not
confirmed on a real iPhone yet. Exercise minutes and standing hours are estimates made from steps and heart rate.

## Layout

- `core`: the watch protocol in Rust, with no Bluetooth or timers in it. `cd core && cargo test`
- `app`: the app. `cd app && npm ci && npm run check`
- `watch-app`: the list of drinks of the water app on the watch, and how it stays equal to the phone's
- `server`: accounts and storage (axum, SQLite). `cd server && cargo test`. With `SIGN_UP=closed` only those who already have an account get a code
- `app/modules/sticky-core`: the Swift and Kotlin between the two, and the widgets

The *iPhone app (unsigned)* workflow builds an IPA and puts it on the Releases page. On a Mac:

    scripts/build-core-ios.sh
    cd app && npm ci && npx expo run:ios --device

The *Android app* workflow builds an APK with a test signature and tries it on an emulator. With the Android SDK and NDK:

    scripts/build-core-android.sh arm64-v8a
    cd app && npm ci && npx expo run:android --device

## Privacy

You sign in with a code sent by email. Health data, food, water, activities, strength sets and goals are stored on the Sticky Shoes
server, with a copy on the phone; you can export it, or delete the account with everything in it from Settings.
When you ask about a meal, the server passes only its words to Google, or the photo you took of it, and remembers the answer under a fingerprint. The phone makes the photo small and takes out where and when it was taken. Neither the phone nor the server keeps it, and Google never hears whose it is.
When you say how you want your body to be, Google gets that together with your age, sex, height, weight, target weight and how much you move, to work out goals for food and moving. It never gets a name or an email, and the server keeps nothing of it.
Weather services learn the place to about five kilometres. Google is asked by the server, which has the key (`GOOGLE_WEATHER_KEY`) and keeps
no list of who asked or where.
The Huawei account ID and the pairing key stay in the iPhone's Keychain and never go to the server.

## Routes and sessions

The phone can record a session itself: distance from GPS, a planned trail with what is left of it, Pause and Stop in the
app and on the lock screen. The counting is in `core/src/trip.rs`. Planning needs two things next to the server:

- a [Valhalla](https://github.com/valhalla/valhalla) with the map of your country, at the address in `VALHALLA`;
- the names of places, made with `scripts/build-places.py`, in the file in `PLACES`.

During a planned session the phone leads the way: an arrow that turns with it, the metres to the next turn, and the turn on
the lock screen (`core/src/lead.rs`). The map around the route is saved on the phone, so that it is there without internet.
A workout that also ran on the watch keeps the numbers of the watch.

The core can also send routes and street maps to the watch (`course.rs`, `streets.rs`), which the app does not use now. The
format of the routes is from Gadgetbridge, that of the maps was worked out by Me7c7 in
[HDataResearch](https://codeberg.org/Me7c7/HDataResearch) (MIT).

The way you took is saved with your account, like your other data, so that it is there on your next phone. Nobody else gets to see it. Your start and destination go to the server to find a route and are not kept.

## Credits and licence

AGPL-3.0. The Huawei watch protocol in `core` is a Rust port of code from
[HuaSideload](https://github.com/burak4arslan/huawei-watch-sideload-ios), which is itself
ported from [Gadgetbridge](https://codeberg.org/Freeyourgadget/Gadgetbridge). That includes
installing apps on the watch. Ring goals,
sleep and workouts are ported from Gadgetbridge directly, and so is how to turn on stress measuring.
Unofficial: not affiliated with or endorsed by Huawei.

The app icon (`app/assets/icon.png`) was drawn by [worstpoetGIT](https://github.com/worstpoetGIT). All rights reserved:
it is not covered by the AGPL licence of the code.

The project is built with AI assistance.

The people of the icon walk in the opening, a film that the phone itself plays while the app starts (`Opening.swift`, `Opening.kt`), and the same rights apply to them. Its steps are made from recordings by mikeask, TinyWorlds and Fantozzi at [OpenGameArt](https://opengameart.org) (all CC0); the gum and the zoom are made for this app.

Fonts: [Peace Sans](https://www.fontsquirrel.com/fonts/peace-sans) by Sergey Ryadovoy and Jovanny Lemonad for titles, [Open Sauce One](https://github.com/marcologous/Open-Sauce-Fonts) for everything else (its empty signs, such as ½ and ≈, are taken out, so that the phone draws its own), both SIL Open Font License.

Food: [McCance and Widdowson's Composition of Foods Integrated Dataset 2021](https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid), contains public sector information licensed under the Open Government Licence v3.0, and [USDA FoodData Central](https://fdc.nal.usda.gov) (public domain). What you type is read on the phone: "half a potato with 150 g of tofu" goes to no server and to no AI. `scripts/foods.py` makes the table.

Weather: you choose on the Weather page: Google (Google Maps Platform), asked by our server, which has the key; or [Open-Meteo](https://open-meteo.com) (CC BY 4.0), a mix of five weather services (Met Office, DWD, ECMWF, Météo-France and the Canadian one). When the chosen one does not answer, it is Open-Meteo, and in Ireland [Met Éireann](https://www.met.ie) after that. Its warnings and its report are shown in Ireland word for word: copyright Met Éireann, source met.ie, under its [open data licence](https://data.gov.ie/dataset/met-eireann-forecast-api). Whether it rains right now is what the radar sees: weather data by [RainViewer](https://www.rainviewer.com). Air quality and pollen are from the Copernicus Atmosphere Monitoring Service, by Open-Meteo. The services learn the place only to about five kilometres. The mix of five was tested on 5,230 hours at the airports of Dublin and Shannon in autumn 2026: when it says 40 %, it rained in 39 of 100 hours. The sun and the moon are worked out on the phone.

Maps: [OpenFreeMap](https://openfreemap.org), © OpenMapTiles. Map data, routes and places:
© [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the ODbL.
