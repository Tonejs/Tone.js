import { expect } from "chai";

import { floor } from "./Math.js";

describe("Math", () => {
	context("floor", () => {
		it("behaves like Math.floor for normal values", () => {
			expect(floor(0)).to.equal(0);
			expect(floor(3.7)).to.equal(3);
			expect(floor(3.9999)).to.equal(3);
			expect(floor(-0.5)).to.equal(-1);
		});

		it("snaps values within EPSILON below an integer up to that integer", () => {
			expect(floor(447.99999999999994)).to.equal(448);
			expect(floor(1 - 1e-7)).to.equal(1);
			expect(floor(-1e-14)).to.equal(0);
		});
	});
});
