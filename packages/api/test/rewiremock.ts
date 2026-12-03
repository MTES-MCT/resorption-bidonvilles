import rewiremock, { addPlugin, overrideEntryPoint } from 'rewiremock/node';
import { plugins } from 'rewiremock';

overrideEntryPoint(module);
const passByPatterns = [
    /\/ServiceError\.?|\/moment\.?|server\/config\.ts/,
    /fromMimeToExtension/,
    /_common\/indicatorKeys/,
    /fetchReport\/buildReportFilters/,
    /server\/utils\/comment\//,
];

rewiremock.passBy(name => name.slice(-2) === '.d' || passByPatterns.some(pattern => pattern.test(name)));
rewiremock.isolation({
    noAutoPassBy: true,
});
addPlugin(plugins.nodejs);
addPlugin(plugins.relative);
addPlugin(plugins.toBeUsed);
addPlugin(plugins.usedByDefault);

export { rewiremock };
export default rewiremock;
