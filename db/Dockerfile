FROM alpine:3 AS schema
COPY init.sql /init.sql
RUN test -s /init.sql
FROM postgres:16-alpine
COPY --from=schema /init.sql /docker-entrypoint-initdb.d/001.sql
