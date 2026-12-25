# How well each Amazon Reviews 2023 category joins the ESCI shopping queries (US locale).
import pathlib
import sys

import duckdb

RAW = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'raw'
db = duckdb.connect()
db.execute(f"""create table ex as select query_id, query, product_id, esci_label
  from '{RAW}/shopping_queries_dataset_examples.parquet' where product_locale = 'us'""")
print('ESCI US products', db.execute('select count(distinct product_id) from ex').fetchone()[0],
      'queries', db.execute('select count(distinct query_id) from ex').fetchone()[0])
for cat in sys.argv[1:]:
    db.execute(f"""create or replace table meta as
      select parent_asin as id, try_cast(price as double) as price
      from read_json('{RAW}/meta_{cat}.jsonl', format='newline_delimited',
                     columns={{parent_asin: 'VARCHAR', price: 'VARCHAR'}})""")
    items, priced = db.execute('select count(*), count(price) from meta').fetchone()
    db.execute("""create or replace table hit as
      select ex.query_id, ex.product_id, ex.esci_label, meta.price from ex join meta on meta.id = ex.product_id""")
    matched, matched_priced = db.execute(
        'select count(distinct product_id), count(distinct product_id) filter (where price is not null) from hit').fetchone()
    print(f'\n{cat}: items {items}, priced {priced / items:.0%}; in ESCI {matched}, of them priced {matched_priced}')
    for k in (3, 5, 8):
        n = db.execute(f"""select count(*) from (select query_id from hit
          where price is not null and esci_label in ('E','S') group by query_id having count(distinct product_id) >= {k})""").fetchone()[0]
        print(f'  queries with >= {k} priced relevant products: {n}')
