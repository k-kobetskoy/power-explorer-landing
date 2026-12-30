// A fixed set of cases, not a FetchXML engine. Each query was run once on a real environment,
// and test/join-example.test.js checks the rows against the two tables.

export interface JoinCase {
  id: string;
  label: string;
  title: string;
  mistake?: boolean;
  xml: string;
  /** The result: the account name and, when the query returns it, the contact name */
  rows: (string | null)[][];
  /** For each contact: whether the link matched it to an account */
  matched: boolean[];
  why: string;
}

export const accounts = [
  { id: 'a1', name: 'Contoso' },
  { id: 'a2', name: 'Fabrikam' },
  { id: 'a3', name: 'Northwind' },
];

export const contacts = [
  { name: 'Ana Silva', account: 'a1' },
  { name: 'Ben Okafor', account: 'a1' },
  { name: 'Chloe Martin', account: 'a2' },
  { name: 'David Kim', account: null },
];

const link = (type: string, inside = '') => `    <link-entity name="contact" from="parentcustomerid" to="accountid" link-type="${type}" alias="c">
      <attribute name="fullname" />${inside}
    </link-entity>`;

const filterLink = (type: string) => `    <filter>
      <link-entity name="contact" from="parentcustomerid" to="accountid" link-type="${type}" />
    </filter>`;

const query = (body: string) => `<fetch>
  <entity name="account">
    <attribute name="name" />
${body}
  </entity>
</fetch>`;

const allWithAnAccount = [true, true, true, false];

export const cases: JoinCase[] = [
  {
    id: 'inner',
    label: 'inner',
    title: 'Accounts with their contacts',
    xml: query(link('inner')),
    rows: [['Contoso', 'Ana Silva'], ['Contoso', 'Ben Okafor'], ['Fabrikam', 'Chloe Martin']],
    matched: allWithAnAccount,
    why: 'Contoso has two contacts, so it comes back twice. Northwind has no contacts, so it is left out.',
  },
  {
    id: 'outer',
    label: 'outer',
    title: 'All accounts, with or without contacts',
    xml: query(link('outer')),
    rows: [['Contoso', 'Ana Silva'], ['Contoso', 'Ben Okafor'], ['Fabrikam', 'Chloe Martin'], ['Northwind', null]],
    matched: allWithAnAccount,
    why: 'Northwind comes back too, with an empty contact. David Kim does not: the query starts from accounts, and this contact has none.',
  },
  {
    id: 'outer-null',
    label: 'outer + null',
    title: 'Accounts without contacts',
    xml: query(`${link('outer')}
    <filter>
      <condition entityname="c" attribute="contactid" operator="null" />
    </filter>`),
    rows: [['Northwind', null]],
    matched: allWithAnAccount,
    why: 'The main filter runs after the join. It keeps only the rows where the contact is empty.',
  },
  {
    id: 'null-in-link',
    label: 'null in the link',
    mistake: true,
    title: 'All accounts, not only those without contacts',
    xml: query(link('outer', `
      <filter>
        <condition attribute="contactid" operator="null" />
      </filter>`)),
    rows: [['Contoso', null], ['Fabrikam', null], ['Northwind', null]],
    matched: [false, false, false, false],
    why: 'Inside the link, the condition only decides which contacts match. Every contact has an id, so none match, and every account comes back.',
  },
  {
    id: 'any',
    label: 'any',
    title: 'Accounts that have a contact',
    xml: query(filterLink('any')),
    rows: [['Contoso'], ['Fabrikam']],
    matched: allWithAnAccount,
    why: 'The filter only checks that a contact exists, so Contoso comes back once. Columns of the contact cannot be returned.',
  },
  {
    id: 'not-any',
    label: 'not any',
    title: 'Accounts without contacts, the short way',
    xml: query(filterLink('not any')),
    rows: [['Northwind']],
    matched: allWithAnAccount,
    why: 'The filter keeps the accounts for which no contact exists. The rows are the same as for outer + null, and the query is shorter.',
  },
];
