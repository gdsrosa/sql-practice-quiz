import type { Option, Question } from './types.ts'

function options(a: string, b: string, c: string, d: string): [Option, Option, Option, Option] {
  return [
    { id: 'a', text: a },
    { id: 'b', text: b },
    { id: 'c', text: c },
    { id: 'd', text: d },
  ]
}

export const QUESTIONS: readonly Question[] = [
  // Joins
  {
    id: 'joins_inner_row_count',
    kind: 'output',
    topic: 'joins',
    difficulty: 'easy',
    prompt: 'What does this query return?',
    setupSql: `CREATE TABLE customers (id INTEGER, name TEXT);
INSERT INTO customers VALUES
  (1, 'Ana'), (2, 'Ben'), (3, 'Cleo');

CREATE TABLE orders (id INTEGER, customer_id INTEGER);
INSERT INTO orders VALUES (10, 1), (11, 1), (12, 2);`,
    sql: `SELECT COUNT(*)
FROM customers c
JOIN orders o ON o.customer_id = c.id;`,
    options: options('2', '3', '4', '9'),
    correctOptionId: 'b',
    hint: 'An inner join returns one row for each matching pair.',
    explanation:
      'Ana matches two orders and Ben matches one, giving 3 rows. Cleo has no orders, so an inner join leaves that row out. A LEFT JOIN would return 4 rows.',
  },
  {
    id: 'joins_left_where_filter',
    kind: 'output',
    topic: 'joins',
    difficulty: 'medium',
    prompt: 'What does this query return?',
    setupSql: `CREATE TABLE customers (id INTEGER, name TEXT);
INSERT INTO customers VALUES
  (1, 'Ana'), (2, 'Ben'), (3, 'Cleo');

CREATE TABLE orders (customer_id INTEGER, status TEXT);
INSERT INTO orders VALUES
  (1, 'paid'), (1, 'open'), (2, 'open');`,
    sql: `SELECT COUNT(*)
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.status = 'paid';`,
    options: options('1', '2', '3', '4'),
    correctOptionId: 'a',
    hint: 'WHERE runs after the join. What is o.status for a customer with no orders?',
    explanation:
      "The LEFT JOIN produces 4 rows, but WHERE then keeps only those with status 'paid', which leaves 1. To keep every customer, move the status condition into the ON clause.",
  },
  {
    id: 'joins_fan_out_sum',
    kind: 'output',
    topic: 'joins',
    difficulty: 'hard',
    prompt: 'Order 1 was sent in two shipments. What does this query return?',
    setupSql: `CREATE TABLE orders (id INTEGER, amount INTEGER);
INSERT INTO orders VALUES (1, 100), (2, 50);

CREATE TABLE shipments (id INTEGER, order_id INTEGER);
INSERT INTO shipments VALUES (1, 1), (2, 1), (3, 2);`,
    sql: `SELECT SUM(o.amount)
FROM orders o
JOIN shipments s ON s.order_id = o.id;`,
    options: options('150', '200', '250', '300'),
    correctOptionId: 'c',
    hint: 'Write out the joined rows before adding the amounts.',
    explanation:
      'Order 1 appears once per shipment, so its amount is counted twice: 100 + 100 + 50 = 250. This is called fan-out. Aggregate shipments to one row per order before joining to avoid it.',
  },

  // GROUP BY and HAVING
  {
    id: 'group_filter_clause',
    kind: 'concept',
    topic: 'group_by_having',
    difficulty: 'easy',
    prompt: 'Which clause filters groups by the result of an aggregate, such as COUNT(*) > 5?',
    options: options('WHERE', 'GROUP BY', 'ORDER BY', 'HAVING'),
    correctOptionId: 'd',
    hint: 'The filter has to run after the groups have been formed.',
    explanation:
      'HAVING filters groups after aggregation. WHERE filters individual rows before grouping, so it cannot use the result of an aggregate.',
  },
  {
    id: 'group_where_then_having',
    kind: 'output',
    topic: 'group_by_having',
    difficulty: 'medium',
    prompt: 'Which regions does this query return?',
    setupSql: `CREATE TABLE sales (region TEXT, amount INTEGER);
INSERT INTO sales VALUES
  ('North', 50), ('North', 70),
  ('South', 200), ('South', 10),
  ('East', 90);`,
    sql: `SELECT region
FROM sales
WHERE amount >= 50
GROUP BY region
HAVING COUNT(*) >= 2
ORDER BY region;`,
    options: options('North\nSouth', 'North', 'South', 'East\nNorth\nSouth'),
    correctOptionId: 'b',
    hint: 'Apply WHERE first, then count what is left in each region.',
    explanation:
      'WHERE removes the South sale of 10 before grouping. North still has 2 rows, while South and East have 1 each, so only North passes HAVING.',
  },
  {
    id: 'group_null_group_count',
    kind: 'output',
    topic: 'group_by_having',
    difficulty: 'hard',
    prompt: 'What does this query return?',
    setupSql: `CREATE TABLE players (name TEXT, team TEXT);
INSERT INTO players VALUES
  ('Ana', 'Red'), ('Ben', NULL),
  ('Cleo', NULL), ('Dan', 'Blue');`,
    sql: `SELECT COUNT(*)
FROM (
  SELECT team
  FROM players
  GROUP BY team
  HAVING COUNT(team) < 2
) AS small_teams;`,
    options: options('1', '2', '3', '4'),
    correctOptionId: 'c',
    hint: 'GROUP BY puts all NULLs in one group. What does COUNT(team) give for that group?',
    explanation:
      'There are three groups: Red, Blue and NULL. COUNT(team) ignores NULLs, so the NULL group has a count of 0 even though it holds two players. All three groups are below 2.',
  },

  // NULL handling
  {
    id: 'null_equals_null',
    kind: 'output',
    topic: 'null_handling',
    difficulty: 'easy',
    prompt: 'What does this query return?',
    setupSql: `CREATE TABLE contacts (name TEXT, phone TEXT);
INSERT INTO contacts VALUES
  ('Ana', '555-0100'), ('Ben', NULL), ('Cleo', NULL);`,
    sql: `SELECT COUNT(*)
FROM contacts
WHERE phone = NULL;`,
    options: options('0', '1', '2', '3'),
    correctOptionId: 'a',
    hint: 'Comparing anything with NULL using = never gives true.',
    explanation:
      'phone = NULL evaluates to NULL for every row, and WHERE keeps only rows that are true. Use phone IS NULL to find the 2 missing numbers.',
  },
  {
    id: 'null_avg_ignores',
    kind: 'output',
    topic: 'null_handling',
    difficulty: 'medium',
    prompt: 'What does this query return?',
    setupSql: `CREATE TABLE reviews (id INTEGER, score INTEGER);
INSERT INTO reviews VALUES (1, 10), (2, NULL), (3, 20);`,
    sql: `SELECT CAST(AVG(score) AS INTEGER)
FROM reviews;`,
    options: options('NULL', '10', '30', '15'),
    correctOptionId: 'd',
    hint: 'How many rows does AVG divide by?',
    explanation:
      'AVG skips NULLs in both the total and the count, so it returns 30 / 2 = 15. To treat a missing score as zero, use AVG(COALESCE(score, 0)), which gives 10.',
  },
  {
    id: 'null_not_in_subquery',
    kind: 'output',
    topic: 'null_handling',
    difficulty: 'hard',
    prompt: 'What does this query return?',
    setupSql: `CREATE TABLE customers (id INTEGER);
INSERT INTO customers VALUES (1), (2), (3);

CREATE TABLE blocked (customer_id INTEGER);
INSERT INTO blocked VALUES (1), (NULL);`,
    sql: `SELECT COUNT(*)
FROM customers
WHERE id NOT IN (SELECT customer_id FROM blocked);`,
    options: options('2', '0', '3', '1'),
    correctOptionId: 'b',
    hint: 'For id 2, NOT IN means: 2 <> 1 AND 2 <> NULL.',
    explanation:
      'A NULL in the list means NOT IN can never be true: it is false for id 1 and NULL for the others. No rows pass. NOT EXISTS handles this safely and would count 2.',
  },

  // CTEs
  {
    id: 'cte_purpose',
    kind: 'concept',
    topic: 'ctes',
    difficulty: 'easy',
    prompt: 'What does a CTE, written with WITH, create?',
    options: options(
      'A permanent table',
      'An index that speeds up the query',
      'A named result you can use within one statement',
      'A view that other users can query',
    ),
    correctOptionId: 'c',
    hint: 'Think about whether you can still use its name in your next query.',
    explanation:
      'A CTE names a query result for the statement it belongs to. Once that statement ends, the name is gone. It is mainly a way to make complex queries easier to read.',
  },
  {
    id: 'cte_chained',
    kind: 'output',
    topic: 'ctes',
    difficulty: 'medium',
    prompt: 'What does this query return?',
    setupSql: `CREATE TABLE orders (customer_id INTEGER, amount INTEGER);
INSERT INTO orders VALUES
  (1, 60), (1, 60), (2, 90), (3, 150);`,
    sql: `WITH totals AS (
  SELECT customer_id, SUM(amount) AS total
  FROM orders
  GROUP BY customer_id
),
big_spenders AS (
  SELECT customer_id
  FROM totals
  WHERE total > 100
)
SELECT COUNT(*)
FROM big_spenders;`,
    options: options('1', '2', '3', '4'),
    correctOptionId: 'b',
    hint: 'Work out the total for each customer first.',
    explanation:
      'The totals are 120, 90 and 150. The second CTE reads from the first and keeps totals over 100, which leaves customers 1 and 3.',
  },
  {
    id: 'cte_recursive_doubling',
    kind: 'output',
    topic: 'ctes',
    difficulty: 'hard',
    prompt: 'What does this query return?',
    setupSql: '-- No tables needed',
    sql: `WITH RECURSIVE doubles AS (
  SELECT 1 AS x
  UNION ALL
  SELECT x * 2
  FROM doubles
  WHERE x < 10
)
SELECT MAX(x)
FROM doubles;`,
    options: options('4', '8', '10', '16'),
    correctOptionId: 'd',
    hint: 'WHERE checks the current x, not the new value it produces.',
    explanation:
      'The rows are 1, 2, 4, 8 and 16. When x is 8 it is still below 10, so the query produces 16. Recursion stops there because 16 fails the condition.',
  },

  // Window functions
  {
    id: 'window_vs_group_by',
    kind: 'concept',
    topic: 'window_functions',
    difficulty: 'easy',
    prompt: 'How does SUM(amount) OVER (PARTITION BY region) differ from SUM(amount) with GROUP BY region?',
    options: options(
      'It keeps every input row',
      'It returns one row per region',
      'It ignores the region column',
      'It only works on sorted tables',
    ),
    correctOptionId: 'a',
    hint: 'Compare how many rows each version returns.',
    explanation:
      "A window function adds a value to each row without collapsing the rows. GROUP BY returns one row per region, so you lose the individual rows' detail.",
  },
  {
    id: 'window_rank_ties',
    kind: 'output',
    topic: 'window_functions',
    difficulty: 'medium',
    prompt: 'What does this query return?',
    setupSql: `CREATE TABLE results (name TEXT, points INTEGER);
INSERT INTO results VALUES
  ('Ana', 90), ('Ben', 90), ('Cleo', 80);`,
    sql: `SELECT name,
  RANK() OVER (ORDER BY points DESC) AS place
FROM results
ORDER BY place, name;`,
    options: options(
      'Ana, 1\nBen, 2\nCleo, 3',
      'Ana, 1\nBen, 1\nCleo, 2',
      'Ana, 1\nBen, 1\nCleo, 3',
      'Ana, 2\nBen, 2\nCleo, 3',
    ),
    correctOptionId: 'c',
    hint: 'RANK and DENSE_RANK treat the place after a tie differently.',
    explanation:
      'Ana and Ben tie for 1. RANK then skips a place, so Cleo is 3. DENSE_RANK would give Cleo 2, and ROW_NUMBER would give each row a different number.',
  },
  {
    id: 'window_running_total_ties',
    kind: 'output',
    topic: 'window_functions',
    difficulty: 'hard',
    prompt: 'Two payments share day 2. What does this query return?',
    setupSql: `CREATE TABLE payments (day INTEGER, amount INTEGER);
INSERT INTO payments VALUES
  (1, 10), (2, 20), (2, 30), (3, 40);`,
    sql: `SELECT amount,
  SUM(amount) OVER (ORDER BY day) AS total
FROM payments
ORDER BY day, amount;`,
    options: options(
      '10, 10\n20, 30\n30, 60\n40, 100',
      '10, 100\n20, 100\n30, 100\n40, 100',
      '10, 10\n20, 50\n30, 50\n40, 40',
      '10, 10\n20, 60\n30, 60\n40, 100',
    ),
    correctOptionId: 'd',
    hint: 'With no frame given, rows with the same ORDER BY value are added together.',
    explanation:
      'The default frame is RANGE, which includes every row with the same day. Both day 2 rows therefore show 60. Add ROWS UNBOUNDED PRECEDING and a column that breaks ties to get a row-by-row total.',
  },
]
