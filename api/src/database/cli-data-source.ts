import { loadAppConfig } from '../config/app-config.js';
import { createDataSource } from './data-source.js';

/** Entry point for the TypeORM CLI (`-d`), which needs an exported DataSource instance. */
export default createDataSource(loadAppConfig().database.url, { poolSize: 1 });
