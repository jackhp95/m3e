import assert from "node:assert/strict";
import { test } from "node:test";

import { symbolFor } from "../../src/internal/icons.js";

// The 59 names of the Basic catalog's `Icon.name` enum (catalogs/basic/v1/catalog.json).
const NAMES =
  "accountCircle add arrowBack arrowForward attachFile calendarToday call camera check close delete download edit event error fastForward favorite favoriteOff folder help home info locationOn lock lockOpen mail menu moreVert moreHoriz notificationsOff notifications pause payment person phone photo play print refresh rewind search send settings share shoppingCart skipNext skipPrevious star starHalf starOff stop upload visibility visibilityOff volumeDown volumeMute volumeOff volumeUp warning".split(
    " ",
  );

test("there are 59 icon names", () => {
  assert.equal(NAMES.length, 59);
});

test("camelCase becomes a snake_case Material Symbols ligature", () => {
  assert.deepEqual(symbolFor("accountCircle"), { name: "account_circle", filled: false });
  assert.deepEqual(symbolFor("arrowBack"), { name: "arrow_back", filled: false });
  assert.deepEqual(symbolFor("notificationsOff"), { name: "notifications_off", filled: false });
  assert.deepEqual(symbolFor("add"), { name: "add", filled: false });
});

test("names whose ligature differs are mapped explicitly", () => {
  assert.equal(symbolFor("camera").name, "photo_camera");
  assert.equal(symbolFor("play").name, "play_arrow");
  assert.equal(symbolFor("rewind").name, "fast_rewind");
  assert.deepEqual(symbolFor("favorite"), { name: "favorite", filled: true });
  assert.deepEqual(symbolFor("favoriteOff"), { name: "favorite", filled: false });
  assert.deepEqual(symbolFor("star"), { name: "star", filled: true });
  assert.deepEqual(symbolFor("starOff"), { name: "star", filled: false });
  assert.deepEqual(symbolFor("starHalf"), { name: "star_half", filled: true });
});

test("every catalog name maps to a lowercase ligature of letters and underscores", () => {
  for (const name of NAMES) assert.match(symbolFor(name).name, /^[a-z]+(_[a-z]+)*$/, name);
});
