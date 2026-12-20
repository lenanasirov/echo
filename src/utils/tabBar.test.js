import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { showsTabBar } from "./tabBar.js";

describe("showsTabBar", () => {
    it("shows on the app's pages", () => {
        for (const path of ["/feed", "/profile", "/memory/12", "/u/lena", "/notifications"]) {
            assert.equal(showsTabBar(path), true, path);
        }
    });

    it("leaves Create and Edit Echo to themselves", () => {
        for (const path of ["/create", "/create/", "/memory/12/edit", "/memory/12/edit/"]) {
            assert.equal(showsTabBar(path), false, path);
        }
    });

    it("still shows when editing your profile", () => {
        assert.equal(showsTabBar("/profile/edit"), true);
    });
});
