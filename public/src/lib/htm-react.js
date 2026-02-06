import { createElement } from "react";
import htm from "htm";

/**
 * htm bound to React.createElement for JSX-like syntax
 * without a build step.
 *
 * Usage: html`<div class="foo">${content}</div>`
 */
export const html = htm.bind(createElement);
