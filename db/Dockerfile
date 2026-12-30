FROM postgres:17-bookworm

COPY --chown=postgres:postgres --chmod=0444 rajpal_production_original_20261230_062055.dump /tmp/rajpal.dump

COPY --chmod=0555 init-db.sh /docker-entrypoint-initdb.d/10-restore.sh


