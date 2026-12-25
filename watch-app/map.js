// The map of a run or a walk that is going on. The phone measures and does all sums (core/src/view.rs of the phone app):
// what it sends are lines in points of this screen, with the wearer in one place and ahead at the top.
// Only what the canvas of this watch knows: fillRect, beginPath, moveTo, lineTo, closePath, stroke, fill, arc.

var WIDE = 408;
var HIGH = 480;
var ME_X = 204;
var ME_Y = 300;

var STREETS = '#4A4A52';
var WAY = '#1487FF';
var BEHIND = '#30D158';
var ME = '#FFFFFF';

function line(ctx, points, color, width) {
    if (!points || points.length < 4) {
        return;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (var i = 2; i + 1 < points.length; i += 2) {
        ctx.lineTo(points[i], points[i + 1]);
    }
    ctx.stroke();
}

function draw(ctx, shown) {
    var i;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, WIDE, HIGH);
    var streets = shown.r || [];
    for (i = 0; i < streets.length; i++) {
        line(ctx, streets[i], STREETS, 5);
    }
    var way = shown.p || [];
    for (i = 0; i < way.length; i++) {
        line(ctx, way[i], shown.b ? BEHIND : WAY, 11);
    }
    if (shown.w) {
        return;
    }
    // An arrow with a black edge, so that it stands out from the line
    var size;
    for (size = 24; size >= 19; size -= 5) {
        ctx.fillStyle = size > 20 ? '#000000' : ME;
        ctx.beginPath();
        ctx.moveTo(ME_X, ME_Y - size);
        ctx.lineTo(ME_X + size * 0.75, ME_Y + size * 0.75);
        ctx.lineTo(ME_X, ME_Y + size * 0.35);
        ctx.lineTo(ME_X - size * 0.75, ME_Y + size * 0.75);
        ctx.closePath();
        ctx.fill();
    }
}

// Buzzes once when a turn is near, and once when the way was left. Metres to the turn only grow when it is a new one.
var NEAR = 35;
var buzzed = false;
var lastTurn = 9999;
var wasOff = false;
function wants(shown) {
    var what = '';
    var turn = shown.k ? shown.k[0] : 9999;
    if (turn > lastTurn + 25) {
        buzzed = false;
    }
    lastTurn = turn;
    if (turn <= NEAR && !buzzed) {
        buzzed = true;
        what = 'long';
    }
    if (shown.o && !wasOff) {
        what = 'long';
    }
    wasOff = !!shown.o;
    return what;
}

function words(shown) {
    if (shown.w) {
        return 'Waiting for GPS';
    }
    if (shown.z) {
        return 'Paused';
    }
    if (shown.o) {
        return 'Off the route';
    }
    if (shown.k) {
        return shown.k[0] + ' m  ' + (shown.k[1] === 'back' ? 'Turn back' : shown.k[1] === 'left' ? '< Left' : 'Right >');
    }
    return shown.g ? 'Straight on' : '';
}

export default {
    draw: draw,
    wants: wants,
    words: words,
    begin: function () {
        buzzed = false;
        lastTurn = 9999;
        wasOff = false;
    }
};
