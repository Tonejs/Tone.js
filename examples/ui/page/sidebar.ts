import { css, html, LitElement } from "lit";
import { customElement, query } from "lit/decorators.js";

import exampleList from "../../ExampleList.json";
import { font, lightGray } from "../styles";

/**
 * Map of group name to a map of example name to example url
 */
type ExampleList = Record<string, Record<string, string>>;

const EXAMPLES: ExampleList = exampleList;
const SCROLL_STORAGE_KEY = "tone-sidebar-scroll";

/**
 * The list of all of the examples
 */
@customElement("tone-sidebar")
export class ToneSidebar extends LitElement {
	@query("li[selected]")
	private _selected: HTMLLIElement;

	static override styles = css`
		:host {
			display: block;
			background-color: ${lightGray};
		}

		ul,
		li {
			padding: 5px 10px;
			text-align: left;
			list-style-type: none;
			font-family: ${font};
			width: 100%;
		}
		ul:last-child {
			padding-bottom: 20px;
		}
		ul span {
			text-align: left;
			text-transform: uppercase;
			border-bottom: 1px solid #616161;
			margin-bottom: 10px;
			/* the line stops at the list's padding instead of overflowing the other side */
			width: calc(100% - 20px);
			display: block;
			font-size: 0.8em;
			color: #616161;
		}

		li a {
			text-decoration: none;
			color: black;
			width: 100%;
			display: block;
		}

		li[selected] {
			border-top-left-radius: 99999px;
			border-bottom-left-radius: 99999px;
			background-color: white;
		}
	`;

	override connectedCallback() {
		super.connectedCallback();
		window.addEventListener("pagehide", this._saveScroll);
	}

	override disconnectedCallback() {
		super.disconnectedCallback();
		window.removeEventListener("pagehide", this._saveScroll);
	}

	private _saveScroll = () => {
		try {
			sessionStorage.setItem(SCROLL_STORAGE_KEY, String(this.scrollTop));
		} catch {
			// ignore storage errors in restricted browsing contexts
		}
	};

	private _loadScroll(): number | null {
		try {
			const saved = sessionStorage.getItem(SCROLL_STORAGE_KEY);
			if (saved !== null) {
				const value = Number(saved);
				if (Number.isFinite(value)) {
					return value;
				}
			}
		} catch {
			// ignore storage errors in restricted browsing contexts
		}
		return null;
	}

	protected override firstUpdated() {
		const savedScroll = this._loadScroll();
		if (savedScroll !== null) {
			this.scrollTop = savedScroll;
			if (this._selected && this.clientHeight > 0) {
				const top = this._selected.offsetTop;
				const bottom = top + this._selected.offsetHeight;
				const visible =
					bottom > this.scrollTop &&
					top < this.scrollTop + this.clientHeight;
				if (!visible) {
					this.scrollTop = top - this.clientHeight / 2;
				}
			}
		} else if (this._selected) {
			// scroll the selected example to the middle of the list
			this.scrollTop = this._selected.offsetTop - this.clientHeight / 2;
		}
	}

	private _renderGroup(group: string) {
		// the example list urls don't include the .html extension
		const exampleName = window.location.pathname
			.split("/")
			.pop()
			.replace(/\.html$/, "");
		const examples = EXAMPLES[group];
		return html`
			<ul id="group">
				<span>${group}</span>
				${Object.keys(examples).map(
					(name) => html`
						<li ?selected=${exampleName === examples[name]}>
							<a href=${examples[name]} @click=${this._saveScroll}
								>${name}</a
							>
						</li>
					`
				)}
			</ul>
		`;
	}

	protected override render() {
		return Object.keys(EXAMPLES).map((group) => this._renderGroup(group));
	}
}

declare global {
	interface HTMLElementTagNameMap {
		"tone-sidebar": ToneSidebar;
	}
}
