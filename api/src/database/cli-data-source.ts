import { loadAppConfig } from '../config/app-config.js';
import { createDataSource } from './data-source.js';

export default createDataSource(loadAppConfig().database.url, { poolSize: 1 });
