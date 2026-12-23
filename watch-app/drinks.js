// What was drunk, and what the phone does not know yet. Old JavaScript on purpose: the watch runs no newer one.
// A drink is [id, ml, time in seconds, taken back, not on the phone yet], the last two 0 or 1.
var PER_MESSAGE = 15;   // a message must stay under 1000 bytes
var MOST = 40;

var list = [];
var parts = [];
var made = 0;

function pad(n) {
    return n < 10 ? '0' + n : '' + n;
}

function dayOf(seconds) {
    var d = new Date(seconds * 1000);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function now() {
    return Math.floor(new Date().getTime() / 1000);
}

// Older days are only kept until the phone has them
function tidy() {
    var today = dayOf(now());
    var kept = [];
    for (var i = 0; i < list.length; i++) {
        if (list[i][4] || dayOf(list[i][2]) === today) {
            kept.push(list[i]);
        }
    }
    while (kept.length > MOST) {
        kept.shift();
    }
    list = kept;
}

function total() {
    var today = dayOf(now());
    var sum = 0;
    for (var i = 0; i < list.length; i++) {
        if (!list[i][3] && dayOf(list[i][2]) === today) {
            sum += list[i][1];
        }
    }
    return sum;
}

function add(ml) {
    var time = now();
    made = made + 1;
    list.push(['w' + time + '-' + made, ml, time, 0, 1]);
    tidy();
}

// Takes back the last drink of today, wherever it was logged. False when there is none.
function undo() {
    var today = dayOf(now());
    var last = -1;
    for (var i = 0; i < list.length; i++) {
        if (!list[i][3] && dayOf(list[i][2]) === today && (last < 0 || list[i][2] >= list[last][2])) {
            last = i;
        }
    }
    if (last < 0) {
        return false;
    }
    list[last][3] = 1;
    list[last][4] = 1;
    return true;
}

// The summary at the end tells the phone whether the watch shows the same as it does, see isSame in wrist.ts
function news(goal, bottle) {
    var today = dayOf(now());
    var count = 0;
    var e = [];
    var left = 0;
    for (var i = 0; i < list.length; i++) {
        if (!list[i][3] && dayOf(list[i][2]) === today) {
            count = count + 1;
        }
        if (list[i][4]) {
            if (e.length < PER_MESSAGE) {
                e.push([list[i][0], list[i][1], list[i][2], list[i][3]]);
            } else {
                left = left + 1;
            }
        }
    }
    return { t: 'log', e: e, left: left, h: [total(), count, goal, bottle].join('/') };
}

// The phone has these. One taken back after it was sent is still news.
function got(known) {
    for (var i = 0; i < known.length; i++) {
        for (var j = 0; j < list.length; j++) {
            if (list[j][0] === known[i][0] && list[j][3] === known[i][1]) {
                list[j][4] = 0;
            }
        }
    }
    tidy();
}

// The phone's list of today, in parts. It replaces ours, except for what the phone does not know yet.
// Returns true when the last part is in.
function today(message) {
    if (message.p === 0) {
        parts = [];
    }
    for (var i = 0; i < message.e.length; i++) {
        parts.push(message.e[i]);
    }
    if (message.p !== message.n - 1 || message.d !== dayOf(now())) {
        return false;
    }
    var next = [];
    var own = {};
    for (var j = 0; j < list.length; j++) {
        if (list[j][4]) {
            next.push(list[j]);
            own[list[j][0]] = 1;
        }
    }
    for (var k = 0; k < parts.length; k++) {
        if (!own[parts[k][0]]) {
            next.push([parts[k][0], parts[k][1], parts[k][2], 0, 0]);
        }
    }
    parts = [];
    list = next;
    return true;
}

export default {
    load: function (saved) {
        list = saved || [];
        tidy();
    },
    save: function () {
        return list;
    },
    total: total,
    add: add,
    undo: undo,
    news: news,
    got: got,
    today: today
};
