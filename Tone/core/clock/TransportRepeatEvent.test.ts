import { expect } from "chai";

import { Offline } from "../../../test/helper/Offline.js";
import { TransportInstance } from "./Transport.js";
import { TransportRepeatEvent } from "./TransportRepeatEvent.js";

describe("TransportRepeatEvent", () => {
	it("can be created and disposed", async () => {
		await Offline((context) => {
			const transport = new TransportInstance({ context });
			const event = new TransportRepeatEvent(transport, {
				duration: 100,
				interval: 4,
				time: 0,
			});
			event.dispose();
		});
	});

	it("generates a unique event ID", async () => {
		await Offline((context) => {
			const transport = new TransportInstance({ context });
			const event = new TransportRepeatEvent(transport, {
				time: 0,
			});
			expect(event.id).to.be.a("number");
			event.dispose();
		});
	});

	it("is removed from the Transport when disposed", async () => {
		await Offline((context) => {
			const transport = new TransportInstance({ context });
			const event = new TransportRepeatEvent(transport, {
				time: 0,
			});
			event.dispose();
			// @ts-ignore
			expect(transport._timeline.length).to.equal(0);
		});
	});

	it("does not double-add sub-tick remainder when starting at a fractional tick", async () => {
		const times: number[] = [];
		await Offline((context) => {
			const transport = new TransportInstance({ context });
			// 120 BPM, 192 PPQ = 384 ticks/s; start at 38.5 ticks, repeat every 0.05s
			transport.scheduleRepeat(
				(time) => times.push(time),
				0.05,
				38.5 / 384
			);
			transport.start(0);
		}, 0.24);
		expect(times).to.have.lengthOf(3);
		expect(times[0]).to.be.closeTo(38.5 / 384, 1e-6);
		expect(times[1]).to.be.closeTo(38.5 / 384 + 0.05, 1e-6);
		expect(times[2]).to.be.closeTo(38.5 / 384 + 0.1, 1e-6);
	});
});
