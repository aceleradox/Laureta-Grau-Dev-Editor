import perfMonitor from './perfMonitor.js';
import errorReporter from './errorReporter.js';
import debugOverlay from './debugOverlay.js';
import policeDirector from './policeDirector.js';
import captureAssist from './captureAssist.js';

// Lista de addons ativos. Qualidade é 100% manual: nenhum addon mexe nos gráficos por FPS.
// autoQuality foi removido de propósito (mudava pixelRatio/fog mesmo desativado).
export default [perfMonitor, errorReporter, debugOverlay, policeDirector, captureAssist];
