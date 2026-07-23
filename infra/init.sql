-- Separate DB for PowerSync bucket storage
CREATE DATABASE powersync_storage;

-- Publication PowerSync replicates from (source DB = gym)
\connect gym
CREATE PUBLICATION powersync FOR ALL TABLES;
