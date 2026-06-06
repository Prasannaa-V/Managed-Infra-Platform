import { logger } from '@mip/utils';
import { QueueConsumer } from './queue-consumer';

const consumer = new QueueConsumer();

async function main() {
  logger.info('Worker service starting', { pid: process.pid });

  await consumer.start();
}

process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await consumer.stop();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  await consumer.stop();
  process.exit(0);
});

main().catch((error) => {
  logger.error('Fatal error', error);
  process.exit(1);
});
