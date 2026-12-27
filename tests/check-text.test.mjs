import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findTextProblems } from "../tools/check-text.mjs";
import { runTool } from "./helpers.mjs";

// Built from code points so this file never holds the characters it tests for.
const EM = String.fromCodePoint(0x2014);
const EN = String.fromCodePoint(0x2013);
const userPath = (...parts) => parts.join("");

describe("findTextProblems", () => {
  it("finds an em dash with its line and column", () => {
    assert.deepEqual(
      findTextProblems(`first line\nsecond ${EM} line`).map((p) => [p.line, p.column, p.rule]),
      [[2, 8, "em dash"]],
    );
  });

  it("finds an en dash", () => {
    assert.deepEqual(findTextProblems(`pages 1${EN}5`).map((p) => p.rule), ["en dash"]);
  });

  it("finds a path inside a personal user folder", () => {
    for (const path of [userPath("C:", "\\Users\\", "pat\\notes.txt"), userPath("c:/", "Users/", "pat/x"), userPath("/c/", "Users/", "pat/x")]) {
      assert.deepEqual(findTextProblems(path).map((p) => p.rule), ["personal path"], path);
    }
  });

  it("allows hyphens and placeholders", () => {
    assert.deepEqual(findTextProblems("F13-F24, 1-2 hours, %USERPROFILE%\\Documents"), []);
  });
});

describe("check-text.mjs", () => {
  it("passes every file in the repository", () => {
    const result = runTool("check-text.mjs");
    assert.equal(result.status, 0, result.stderr);
  });
});
