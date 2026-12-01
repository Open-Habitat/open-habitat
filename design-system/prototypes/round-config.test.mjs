// node --test design-system/prototypes/round-config.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readConfig, checkRoundCSS, escapeHTML, roundInfo} from './round-config.mjs';

test('reads literal TSX metadata without executing the browser module', () => {
  const config = readConfig(`
    import React from 'react';
    document.body.append(<main />);
    // export const title = 'not the title';
    const example = "export const title = 'not this either'";
    export const title: string = 'A & B: \\'quoted\\'';
    export const check = {ready: '.ready', clicks: [['button'], []]} as const;
  `);
  assert.deepEqual(config, {title:"A & B: 'quoted'", check:{ready:'.ready', clicks:[['button'], []]}});
  assert.equal(escapeHTML(config.title), 'A &amp; B: &#39;quoted&#39;');
});

test('malformed or executable metadata cannot silently become configuration', () => {
  for (const source of [
    `const title = 'not exported'`,
    `export const title = ''`,
    `export let title = 'mutable'`,
    `export const title = getTitle()`,
    `export const title = 'ok'; export const check = { ...other }`,
    `export const title = 'ok'; export const check = { get ready() { return '.x'; } }`,
    `export const title = 'ok'; export const check = { clicks: references }`,
  ]) assert.throws(() => readConfig(source));
  for (const arg of ['', '../rounds/example', 'rounds/../example', 'rounds/example/child', '--unknown']) assert.throws(() => roundInfo(arg), /Expected rounds/);
});

test('pre-build CSS gate rejects hidden pickers, not visible overrides or comments', () => {
  for (const css of [
    '@media (max-width: 600px) { .proto-picker { display: none !important; } }',
    '.proto-picker-item { visibility: hidden; }',
    '.proto-picker { opacity:0!important }',
    '.proto-picker { opacity: 0.0; }',
    '.proto-picker { content-visibility: hidden; }',
  ]) assert.throws(() => checkRoundCSS(css, 'round.css'));
  for (const css of [
    '/* .proto-picker { display: none; } */ .proto-picker-item { white-space: nowrap; }',
    '.proto-picker { opacity: 0.5; }',
  ]) assert.doesNotThrow(() => checkRoundCSS(css, 'round.css'));
});
