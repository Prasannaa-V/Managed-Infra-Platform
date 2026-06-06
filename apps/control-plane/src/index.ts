import app from './server';
import { config } from './config';
import { logger } from '@mip/utils';

const server = app.listen(config.apiPort, config.apiHostname, () => {
  logger.info(`Control plane API listening`, {
    url: `http://${config.apiHostname}:${config.apiPort}`,
    environment: config.nodeEnv,
  });
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});
