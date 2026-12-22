#!/usr/bin/env python3
"""Makes places.db, the names people search for, from an OpenStreetMap file (.osm.pbf).

pip install osmium, then: build-places.py ireland.osm.pbf places.db
The data is © OpenStreetMap contributors, under the ODbL.
"""
import math
import os
import sqlite3
import sys

import osmium

# How much more likely it is that someone means this one. A step is a factor of about three.
TOWNS = {"city": 7, "town": 6, "suburb": 5, "village": 5, "hamlet": 3.5, "neighbourhood": 3.5, "island": 4, "locality": 2.5}
KINDS = {
    "natural": {"peak": 5, "beach": 4.5, "wood": 3, "water": 3.5, "cape": 3.5, "bay": 3, "valley": 4, "cliff": 3.5, "ridge": 4.5, "arete": 4, "saddle": 3.5, "hill": 4.5, "spring": 2.5},
    "leisure": {"park": 4.5, "nature_reserve": 5, "sports_centre": 3.5, "stadium": 4, "pitch": 2, "golf_course": 3, "track": 3.5, "garden": 3},
    "tourism": {"attraction": 5, "viewpoint": 4.5, "information": 3, "museum": 4, "hotel": 3, "hostel": 3, "camp_site": 3, "guest_house": 2, "picnic_site": 3},
    "historic": {"monastery": 4.5, "castle": 4, "monument": 3.5, "ruins": 3.5, "archaeological_site": 3},
    "railway": {"station": 5, "halt": 4.5, "tram_stop": 4},
    "amenity": {"parking": 3, "university": 4, "college": 3.5, "school": 2.5, "hospital": 3.5, "cafe": 2, "pub": 2.5, "place_of_worship": 2},
    "waterway": {"waterfall": 4.5},
    "boundary": {"national_park": 5.5},
    "landuse": {"forest": 3.5, "recreation_ground": 3.5},
    "route": {"hiking": 4, "foot": 4, "walking": 4},
    "shop": {"mall": 4, "supermarket": 2.5},
}
ROADS = {"trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "pedestrian", "service", "footway", "path", "track", "cycleway"}


def kind_of(tags):
    if tags.get("place") in TOWNS:
        return tags["place"], TOWNS[tags["place"]]
    for key, values in KINDS.items():
        if tags.get(key) in values:
            return tags[key].replace("_", " "), values[tags[key]]
    if tags.get("highway") in ROADS:
        trail = tags["highway"] in ("path", "footway", "track")
        return ("trail", 3) if trail else ("street", 2)
    return None


def main(source, target):
    found, towns, seen = [], [], set()
    # Large parks and long trails are made of several lines: the middle of the first ones will do
    large, parts = [], {}
    for item in osmium.FileProcessor(source, osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter("name")):
        kind = kind_of(item.tags)
        ways = [member.ref for member in item.members if member.type == "w"][:40]
        if kind and ways:
            large.append((item.tags["name"], kind, ways))
            parts.update(dict.fromkeys(ways))
    for item in osmium.FileProcessor(source).with_locations().with_filter(osmium.filter.IdFilter(parts).enable_for(osmium.osm.WAY)):
        if item.is_way() and item.id in parts:
            spots = [node.location for node in item.nodes if node.location.valid()]
            if spots:
                parts[item.id] = (sum(spot.lat for spot in spots) / len(spots), sum(spot.lon for spot in spots) / len(spots))
    for name, (what, weight), ways in large:
        spots = [parts[way] for way in ways if parts[way]]
        if spots:
            # A trail starts at its first line
            lat, lon = spots[0] if what in KINDS["route"] else (sum(s[0] for s in spots) / len(spots), sum(s[1] for s in spots) / len(spots))
            seen.add((name.lower(), what, round(lat / 0.02), round(lon / 0.03)))
            found.append((name, "trail" if what in KINDS["route"] else what, weight, lat, lon))
    items = osmium.FileProcessor(source).with_locations().with_filter(osmium.filter.KeyFilter("name"))
    for item in items:
        kind = kind_of(item.tags)
        if not kind:
            continue
        if item.is_node():
            lat, lon = item.lat, item.lon
        elif item.is_way():
            spots = [node.location for node in item.nodes if node.location.valid()]
            if not spots:
                continue
            closed = len(spots) > 3 and item.nodes[0].ref == item.nodes[-1].ref
            # The middle of an area, but a spot on the street itself
            lat = sum(spot.lat for spot in spots) / len(spots) if closed else spots[len(spots) // 2].lat
            lon = sum(spot.lon for spot in spots) / len(spots) if closed else spots[len(spots) // 2].lon
        else:
            continue
        what, weight = kind
        names = {item.tags["name"], item.tags.get("name:en", item.tags["name"])}
        for name in names:
            # A street is in many pieces: one of them within about 2 km is enough
            mark = (name.lower(), what, round(lat / 0.02), round(lon / 0.03))
            if mark in seen:
                continue
            seen.add(mark)
            found.append((name, what, weight, lat, lon))
        if what in ("city", "town", "suburb", "village"):
            towns.append((item.tags.get("name:en", item.tags["name"]), lat, lon))

    grid = {}
    for town in towns:
        grid.setdefault((int(town[1] * 5), int(town[2] * 5)), []).append(town)

    def area(name, lat, lon):
        row, column = int(lat * 5), int(lon * 5)
        near = [town for r in (-1, 0, 1) for c in (-1, 0, 1) for town in grid.get((row + r, column + c), []) if town[0] != name]
        return min(near, key=lambda town: math.hypot(town[1] - lat, (town[2] - lon) * 0.6))[0] if near else ""

    if os.path.exists(target):
        os.remove(target)
    db = sqlite3.connect(target)
    db.executescript("""
        CREATE TABLE places (id INTEGER PRIMARY KEY, name TEXT, what TEXT, area TEXT, lat REAL, lon REAL, weight REAL);
        CREATE VIRTUAL TABLE names USING fts5(name, area, content='', tokenize='unicode61 remove_diacritics 2', prefix='2 3');
    """)
    db.executemany(
        "INSERT INTO places (name, what, weight, lat, lon, area) VALUES (?, ?, ?, ?, ?, ?)",
        ((*place, area(place[0], place[3], place[4])) for place in found),
    )
    db.execute("INSERT INTO names (rowid, name, area) SELECT id, name, area FROM places")
    db.commit()
    db.execute("INSERT INTO names (names) VALUES ('optimize')")
    db.commit()
    db.execute("VACUUM")
    print(len(found), "places,", os.path.getsize(target) // 1_000_000, "MB")


main(*sys.argv[1:])
