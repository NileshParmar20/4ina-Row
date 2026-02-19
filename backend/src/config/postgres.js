const { Sequelize } = require("sequelize");
const logger = require("../utils/logger");

const sequelize = new Sequelize(
  process.env.POSTGRES_DB,
  process.env.POSTGRES_USER,
  process.env.POSTGRES_PASSWORD,
  {
    host:    process.env.POSTGRES_HOST || "localhost",
    port:    Number(process.env.POSTGRES_PORT) || 5432,
    dialect: "postgres",
    logging: (msg) => logger.debug(msg),
    pool: {
      max:     10,
      min:     2,
      acquire: 30_000,
      idle:    10_000,
    },
  }
);

module.exports = { sequelize };
