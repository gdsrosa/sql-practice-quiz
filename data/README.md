# data

Where the analysis of the quiz events takes place.

- `raw/`: untouched event exports. Ignored by git because they contain visitor ids.
- `analysis/`: DuckDB and dbt work. SQL is committed; `.duckdb` files are ignored.
