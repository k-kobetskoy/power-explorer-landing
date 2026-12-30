import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { accounts, cases, contacts } from '../src/components/JoinExample/cases.ts';

const contactsOf = (account, linked) => linked.filter((contact) => contact.account === account.id);

const inner = (linked) =>
  accounts.flatMap((account) => contactsOf(account, linked).map((contact) => [account.name, contact.name]));

const outer = (linked) =>
  accounts.flatMap((account) => {
    const own = contactsOf(account, linked);
    return own.length ? own.map((contact) => [account.name, contact.name]) : [[account.name, null]];
  });

const accountsWhere = (hasContact) =>
  accounts.filter((account) => contactsOf(account, contacts).length > 0 === hasContact).map((account) => [account.name]);

/** A contact has an id as long as it exists, so `contactid null` inside a link leaves none to match */
const withoutId = contacts.filter((contact) => contact.name === null);

/** `linked` are the contacts that the link can match, `rows` is what the query returns */
const rules = {
  'inner': { linked: contacts, rows: () => inner(contacts) },
  'outer': { linked: contacts, rows: () => outer(contacts) },
  'outer-null': { linked: contacts, rows: () => outer(contacts).filter(([, contact]) => contact === null) },
  'null-in-link': { linked: withoutId, rows: () => outer(withoutId) },
  'any': { linked: contacts, rows: () => accountsWhere(true) },
  'not-any': { linked: contacts, rows: () => accountsWhere(false) },
};

const matched = (linked) =>
  contacts.map((contact) => linked.includes(contact) && accounts.some((account) => account.id === contact.account));

// The queries set no order, so the order of the rows says nothing
const sorted = (rows) => rows.map((row) => JSON.stringify(row)).sort();

describe('the example of joins', () => {
  it('has a rule here for every case', () => {
    assert.deepEqual(cases.map((item) => item.id).sort(), Object.keys(rules).sort());
  });

  it('has an account with two contacts, one without contacts and a contact without an account', () => {
    const counts = accounts.map((account) => contactsOf(account, contacts).length);
    assert.ok(counts.includes(2));
    assert.ok(counts.includes(0));
    assert.ok(contacts.some((contact) => contact.account === null));
  });

  for (const item of cases) {
    it(`shows the rows and the matched contacts of "${item.label}"`, () => {
      const rule = rules[item.id];
      assert.deepEqual(sorted(item.rows), sorted(rule.rows()));
      assert.deepEqual(item.matched, matched(rule.linked));
    });
  }
});
