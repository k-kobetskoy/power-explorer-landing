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

const NO_ID = 'attribute="contactid" operator="null"';

/**
 * `linkType` and `conditions` are what the XML must say for these rows,
 * `linked` are the contacts that the link can match, `rows` is what the query returns
 */
const rules = {
  'inner': { linkType: 'inner', conditions: [], linked: contacts, rows: () => inner(contacts) },
  'outer': { linkType: 'outer', conditions: [], linked: contacts, rows: () => outer(contacts) },
  'outer-null': {
    linkType: 'outer',
    conditions: [`in the main filter: entityname="c" ${NO_ID}`],
    linked: contacts,
    rows: () => outer(contacts).filter(([, contact]) => contact === null),
  },
  'null-in-link': { linkType: 'outer', conditions: [`in the link: ${NO_ID}`], linked: withoutId, rows: () => outer(withoutId) },
  'any': { linkType: 'any', conditions: [], linked: contacts, rows: () => accountsWhere(true) },
  'not-any': { linkType: 'not any', conditions: [], linked: contacts, rows: () => accountsWhere(false) },
};

/** The parts of a query that decide its rows: the link type, and each condition with its place */
const readXml = (xml) => {
  const link = xml.match(/<link-entity [^>]*\/>|<link-entity [\s\S]*<\/link-entity>/);
  const inLink = (index) => index > link.index && index < link.index + link[0].length;
  return {
    linkTypes: [...xml.matchAll(/link-type="([^"]*)"/g)].map(([, type]) => type),
    conditions: [...xml.matchAll(/<condition (.*?) \/>/g)]
      .map((found) => `${inLink(found.index) ? 'in the link' : 'in the main filter'}: ${found[1]}`),
  };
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
    it(`has the query that gives the rows of "${item.label}"`, () => {
      const { linkType, conditions } = rules[item.id];
      assert.deepEqual(readXml(item.xml), { linkTypes: [linkType], conditions });
    });

    it(`shows the rows and the matched contacts of "${item.label}"`, () => {
      const rule = rules[item.id];
      assert.deepEqual(sorted(item.rows), sorted(rule.rows()));
      assert.deepEqual(item.matched, matched(rule.linked));
    });
  }
});
