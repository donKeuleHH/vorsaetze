const test = require("node:test");
const assert = require("node:assert");
const { tag, schritte, lesen } = require("../supabase/functions/schritte/lesen.js");
test("Datumsformate aus Kurzbefehle", () => {
  for (const t of ["2027-01-05T00:00:00+01:00", "05.01.2027, 00:00", "5.1.27 00:00", "5. Jan. 2027 um 00:00", "5. Januar 2027 um 00:00:00 MEZ", "Jan 5, 2027 at 12:00 AM", "5 Jan 2027 at 00:00"]) assert.equal(tag(t), "2027-01-05", t);
  assert.equal(tag("3. März 2027"), "2027-03-03"); assert.equal(tag("heute"), null);
});
test("Zahlenformate", () => {
  for (const [t, n] of [["8234", 8234], ["8.234", 8234], ["8,234", 8234], ["10.250,4 Schritte", 10250], ["10,250.4 count", 10250], ["8234.6", 8235], ["812", 812], ["9 123", 9123], ["–", null]]) assert.equal(schritte(t), n, t);
});
test("Listen als Text oder Feld, ungleiche Längen fliegen raus", () => {
  assert.deepEqual(lesen("2027-01-04\n2027-01-05", "9.000\n4.500").werte, { "2027-01-04": 9000, "2027-01-05": 4500 });
  assert.deepEqual(lesen(["2027-01-05"], [4500]).werte, { "2027-01-05": 4500 });
  assert.deepEqual(lesen("2027-01-05\n2027-01-05", "1000\n500").werte, { "2027-01-05": 1500 });
  assert.deepEqual(lesen("2027-01-04\n2027-01-05", "9000").werte, {}); assert.deepEqual(lesen("", "").werte, {});
});
