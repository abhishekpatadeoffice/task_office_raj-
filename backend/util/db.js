import pg from "pg";
import dotenv from "dotenv";
// dotenv.config({ path: './.env.development' });
const { Pool, types } = pg;

import path from "path";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path:path.resolve(__dirname, '../.env.development') });

types.setTypeParser(1114, str => new Date(str + 'Z'));
export const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASS,
  port: process.env.DB_PORT,
  max: 1000,
  idleTimeoutMillis: 6000000,
  connectionTimeoutMillis: 6000000,
});

pool.on("connect", () => {
  console.log("connected to DB");
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL error:", err);
  process.exit(-1);
});

const query = async (text, params = []) => {
  const client = await pool.connect();
  try {
    const res = await client.query(text, params);
   
    return res;
  } finally {
    client.release();
  }
};


export default query;