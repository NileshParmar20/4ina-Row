process.env.KAFKAJS_NO_PARTITIONER_WARNING = "1";
const { Kafka, Partitioners, logLevel } = require("kafkajs");
const logger = require("../utils/logger");

const kafka = new Kafka({
  clientId: "4inrow-analytics-worker",
  brokers:  (process.env.KAFKA_BROKERS || "kafka:29092").split(","),
  logLevel: logLevel.WARN,
  sasl: process.env.KAFKA_SASL_USERNAME ? {
    mechanism: "scram-sha-256",
    username:  process.env.KAFKA_SASL_USERNAME,
    password:  process.env.KAFKA_SASL_PASSWORD,
  } : undefined,
  ssl: !!process.env.KAFKA_SASL_USERNAME,
  retry: { retries: 15, initialRetryTime: 500, multiplier: 2 },
});


let ready = false;

async function initKafkaProducer() {
  await producer.connect();
  ready = true;
  logger.info("Kafka producer connected");

  producer.on(producer.events.DISCONNECT, () => {
    ready = false;
    logger.warn("Kafka producer disconnected");
  });
}

/**
 * Publish a game event to Kafka.
 * @param {string} eventType  - e.g. GAME_START, MOVE_MADE, GAME_END, FORFEIT
 * @param {object} payload
 */
async function publishEvent(eventType, payload) {
  if (!ready) {
    logger.warn("Kafka not ready – dropping event", { eventType });
    return;
  }

  const message = {
    key:   payload.gameID || "unknown",
    value: JSON.stringify({ eventType, ts: new Date().toISOString(), ...payload }),
  };

  try {
    await producer.send({
      topic:    process.env.KAFKA_TOPIC_GAME_EVENTS || "GAME_EVENTS",
      messages: [message],
    });
  } catch (err) {
    logger.error("Kafka publish error", { eventType, err });
  }
}

module.exports = { initKafkaProducer, publishEvent };
