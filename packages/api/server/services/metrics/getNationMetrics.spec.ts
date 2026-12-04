import chai from 'chai';
import sinon from 'sinon';
import sinonChai from 'sinon-chai';

import { rewiremock } from '#test/rewiremock';
import ServiceError from '#server/errors/ServiceError';
import dateUtils from '#server/utils/date';
import { serialized as fakeUser } from '#test/utils/user';

const { expect } = chai;
chai.use(sinonChai);

const sandbox = sinon.createSandbox();

const stubs = {
    getNationData: sandbox.stub(),
};

rewiremock('#server/models/metricsModel').with({
    getNationData: stubs.getNationData,
});

// l'utilitaire de dates est pur : on conserve l'implémentation réelle
rewiremock('#server/utils/date').with(dateUtils);

rewiremock.enable();
// eslint-disable-next-line import/newline-after-import, import/first
import getNationMetrics from './getNationMetrics';
rewiremock.disable();

const FROM = new Date(2024, 0, 1);
const TO = new Date(2024, 11, 31);

type Row = {
    shantytown_id: number,
    input_date: Date,
    known_since: Date,
    closed_at: Date | null,
    population_total: number | null,
    access_to_water: boolean,
    region_code: string,
    region_name: string,
    is_oversea: boolean,
    departement_code: string,
    departement_name: string,
    origins: string[] | null,
};

function buildRow(overrides: Partial<Row>): Row {
    return {
        shantytown_id: 1,
        input_date: new Date(2023, 5, 1),
        known_since: new Date(2022, 0, 1),
        closed_at: null,
        population_total: 10,
        access_to_water: false,
        region_code: '93',
        region_name: 'Provence-Alpes-Côte d\'Azur',
        is_oversea: false,
        departement_code: '13',
        departement_name: 'Bouches-du-Rhône',
        origins: ['european'],
        ...overrides,
    };
}

function buildUser(national: boolean, regionCodes: string[] = []): any {
    const user: any = fakeUser();
    user.permissions.shantytown.list.allowed_on_national = national;
    user.permissions.shantytown.list.allowed_on = {
        regions: regionCodes.map(code => ({ region: { code } })),
    };
    return user;
}

// Jeu de données, trié par shantytown_id puis input_date décroissant
// Site 1 : eau, ouvert aux deux dates (2 lignes d'historique), dept 13
// Site 2 : eau, fermé après `from`, dept 13
// Site 3 : sans eau, dept 84
// Site 4 : eau, apparu entre from et to, dept 75 (région 11)
// Site 5 : eau, population null, outre-mer (région 01, dept 971)
function buildDataset(): Row[] {
    return [
        buildRow({
            shantytown_id: 1, input_date: new Date(2024, 5, 1), population_total: 10, access_to_water: true,
        }),
        buildRow({
            shantytown_id: 1, input_date: new Date(2023, 5, 1), population_total: 8, access_to_water: true,
        }),
        buildRow({
            shantytown_id: 2, input_date: new Date(2023, 5, 1), closed_at: new Date(2024, 8, 1), population_total: 5, access_to_water: true,
        }),
        buildRow({
            shantytown_id: 3,
            input_date: new Date(2023, 1, 1),
            population_total: 7,
            access_to_water: false,
            departement_code: '84',
            departement_name: 'Vaucluse',
        }),
        buildRow({
            shantytown_id: 4,
            input_date: new Date(2024, 4, 1),
            known_since: new Date(2024, 4, 1),
            population_total: 20,
            access_to_water: true,
            region_code: '11',
            region_name: 'Île-de-France',
            departement_code: '75',
            departement_name: 'Paris',
        }),
        buildRow({
            shantytown_id: 5,
            input_date: new Date(2023, 2, 1),
            population_total: null,
            access_to_water: true,
            region_code: '01',
            region_name: 'Guadeloupe',
            is_oversea: true,
            departement_code: '971',
            departement_name: 'Guadeloupe',
            origins: null,
        }),
    ];
}

describe('services/metrics', () => {
    describe('getNationMetrics()', () => {
        afterEach(() => {
            sandbox.reset();
        });

        describe('niveaux nation', () => {
            it('retourne [france, metropole, outremer] pour un utilisateur national', async () => {
                stubs.getNationData.resolves(buildDataset());

                const result = await getNationMetrics(buildUser(true), FROM, TO);

                expect(stubs.getNationData).to.have.been.calledOnce;
                expect(result.map(el => el.uid)).to.deep.equal(['france', 'metropole', 'outremer']);
                expect(result.every(el => el.level === 'nation')).to.be.true;
            });

            it('initialise les indicateurs eau à { from: 0, to: 0 } quand il n\'y a aucune donnée', async () => {
                stubs.getNationData.resolves([]);

                const [france, metropole, outremer] = await getNationMetrics(buildUser(true), FROM, TO);

                [france, metropole, outremer].forEach((nation) => {
                    expect(nation.metrics.number_of_towns_with_water).to.deep.equal({ from: 0, to: 0 });
                    expect(nation.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 0 });
                });
            });

            it('agrège l\'eau par période sur la France entière', async () => {
                stubs.getNationData.resolves(buildDataset());

                const [france] = await getNationMetrics(buildUser(true), FROM, TO);

                // from : sites 1 (8), 2 (5, fermé depuis), 5 (null => 0) ; site 3 sans eau
                expect(france.metrics.number_of_towns_with_water.from).to.equal(3);
                expect(france.metrics.number_of_persons_with_water.from).to.equal(13);
                // to : sites 1 (10), 4 (20), 5 (0) ; site 2 fermé exclu
                expect(france.metrics.number_of_towns_with_water.to).to.equal(3);
                expect(france.metrics.number_of_persons_with_water.to).to.equal(30);
            });

            it('compte l\'eau d\'un site fermé après from dans from et pas dans to', async () => {
                stubs.getNationData.resolves([
                    buildRow({
                        shantytown_id: 2, input_date: new Date(2023, 5, 1), closed_at: new Date(2024, 8, 1), population_total: 5, access_to_water: true,
                    }),
                ]);

                const [france] = await getNationMetrics(buildUser(true), FROM, TO);

                expect(france.metrics.number_of_towns_with_water).to.deep.equal({ from: 1, to: 0 });
                expect(france.metrics.number_of_persons_with_water).to.deep.equal({ from: 5, to: 0 });
                // les autres indicateurs conservent leur comportement
                expect(france.metrics.number_of_towns).to.deep.equal({ from: 1, to: 0 });
            });

            it('compte un site avec eau ouvert aux deux dates dans from et to, avec la ligne d\'historique de chaque période', async () => {
                stubs.getNationData.resolves([
                    buildRow({
                        shantytown_id: 1, input_date: new Date(2024, 5, 1), population_total: 10, access_to_water: true,
                    }),
                    buildRow({
                        shantytown_id: 1, input_date: new Date(2023, 5, 1), population_total: 8, access_to_water: true,
                    }),
                ]);

                const [france] = await getNationMetrics(buildUser(true), FROM, TO);

                expect(france.metrics.number_of_towns_with_water).to.deep.equal({ from: 1, to: 1 });
                expect(france.metrics.number_of_persons_with_water).to.deep.equal({ from: 8, to: 10 });
            });

            it('utilise la ligne retenue par période : eau uniquement à la date to', async () => {
                stubs.getNationData.resolves([
                    buildRow({
                        shantytown_id: 1, input_date: new Date(2024, 5, 1), population_total: 10, access_to_water: true,
                    }),
                    buildRow({
                        shantytown_id: 1, input_date: new Date(2023, 5, 1), population_total: 8, access_to_water: false,
                    }),
                ]);

                const [france] = await getNationMetrics(buildUser(true), FROM, TO);

                expect(france.metrics.number_of_towns_with_water).to.deep.equal({ from: 0, to: 1 });
                expect(france.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 10 });
            });

            it('ne compte pas l\'eau d\'un site sans accès à l\'eau', async () => {
                stubs.getNationData.resolves([
                    buildRow({ shantytown_id: 3, access_to_water: false, population_total: 7 }),
                ]);

                const [france] = await getNationMetrics(buildUser(true), FROM, TO);

                expect(france.metrics.number_of_towns_with_water).to.deep.equal({ from: 0, to: 0 });
                expect(france.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 0 });
                expect(france.metrics.number_of_towns).to.deep.equal({ from: 1, to: 1 });
            });

            it('compte un site apparu entre from et to uniquement dans to', async () => {
                stubs.getNationData.resolves([
                    buildRow({
                        shantytown_id: 4,
                        input_date: new Date(2024, 4, 1),
                        known_since: new Date(2024, 4, 1),
                        population_total: 20,
                        access_to_water: true,
                    }),
                ]);

                const [france] = await getNationMetrics(buildUser(true), FROM, TO);

                expect(france.metrics.number_of_towns_with_water).to.deep.equal({ from: 0, to: 1 });
                expect(france.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 20 });
            });

            it('compte les habitants d\'un site avec eau et population null comme 0', async () => {
                stubs.getNationData.resolves([
                    buildRow({ shantytown_id: 5, population_total: null, access_to_water: true }),
                ]);

                const [france] = await getNationMetrics(buildUser(true), FROM, TO);

                expect(france.metrics.number_of_towns_with_water).to.deep.equal({ from: 1, to: 1 });
                expect(france.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 0 });
            });

            it('sépare métropole et outre-mer', async () => {
                stubs.getNationData.resolves(buildDataset());

                const [, metropole, outremer] = await getNationMetrics(buildUser(true), FROM, TO);

                expect(metropole.metrics.number_of_towns_with_water).to.deep.equal({ from: 2, to: 2 });
                expect(metropole.metrics.number_of_persons_with_water).to.deep.equal({ from: 13, to: 30 });
                expect(outremer.metrics.number_of_towns_with_water).to.deep.equal({ from: 1, to: 1 });
                expect(outremer.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 0 });
            });
        });

        describe('hiérarchie régions et départements', () => {
            // Object.values() trie les clés entières ('11', '93') par ordre croissant
            it('fait remonter le département des régions outre-mer dans les enfants de france et outremer', async () => {
                stubs.getNationData.resolves(buildDataset());

                const [france, metropole, outremer] = await getNationMetrics(buildUser(true), FROM, TO);

                expect(france.children.map(el => `${el.level}:${el.uid}`)).to.deep.equal([
                    'region:11',
                    'region:93',
                    'departement:971',
                ]);
                expect(metropole.children.map(el => el.uid)).to.deep.equal(['11', '93']);
                expect(outremer.children.map(el => `${el.level}:${el.uid}`)).to.deep.equal(['departement:971']);
            });

            it('agrège l\'eau par région et par département', async () => {
                stubs.getNationData.resolves(buildDataset());

                const [, metropole, outremer] = await getNationMetrics(buildUser(true), FROM, TO);

                const paca = metropole.children.find(el => el.uid === '93');
                expect(paca.metrics.number_of_towns_with_water).to.deep.equal({ from: 2, to: 1 });
                expect(paca.metrics.number_of_persons_with_water).to.deep.equal({ from: 13, to: 10 });

                const bdr = paca.children.find(el => el.uid === '13');
                expect(bdr.metrics.number_of_towns_with_water).to.deep.equal({ from: 2, to: 1 });
                expect(bdr.metrics.number_of_persons_with_water).to.deep.equal({ from: 13, to: 10 });

                const vaucluse = paca.children.find(el => el.uid === '84');
                expect(vaucluse.metrics.number_of_towns_with_water).to.deep.equal({ from: 0, to: 0 });
                expect(vaucluse.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 0 });

                const idf = metropole.children.find(el => el.uid === '11');
                expect(idf.metrics.number_of_towns_with_water).to.deep.equal({ from: 0, to: 1 });
                expect(idf.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 20 });
                expect(idf.children[0].metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 20 });

                const guadeloupe = outremer.children[0];
                expect(guadeloupe.metrics.number_of_towns_with_water).to.deep.equal({ from: 1, to: 1 });
                expect(guadeloupe.metrics.number_of_persons_with_water).to.deep.equal({ from: 0, to: 0 });
            });
        });

        describe('permissions', () => {
            it('retourne les régions métropolitaines pour un utilisateur limité à la métropole', async () => {
                stubs.getNationData.resolves(buildDataset());

                const result = await getNationMetrics(buildUser(false, ['93']), FROM, TO);

                expect(result.map(el => el.uid)).to.deep.equal(['11', '93']);
                expect(result.every(el => el.level === 'region')).to.be.true;
            });

            it('retourne les départements outre-mer pour un utilisateur limité à l\'outre-mer', async () => {
                stubs.getNationData.resolves(buildDataset());

                const result = await getNationMetrics(buildUser(false, ['01']), FROM, TO);

                expect(result.map(el => el.uid)).to.deep.equal(['971']);
                expect(result[0].level).to.equal('departement');
            });

            it('retourne un tableau vide si l\'utilisateur n\'a aucun territoire', async () => {
                stubs.getNationData.resolves(buildDataset());

                const result = await getNationMetrics(buildUser(false, []), FROM, TO);

                expect(result).to.deep.equal([]);
            });
        });

        describe('erreurs', () => {
            it('renvoie une ServiceError \'fetch_failed\' si le modèle échoue', async () => {
                stubs.getNationData.rejects(new Error('db error'));

                let responseError: any;
                try {
                    await getNationMetrics(buildUser(true), FROM, TO);
                } catch (error) {
                    responseError = error;
                }

                expect(responseError).to.be.instanceOf(ServiceError);
                expect(responseError.code).to.be.eql('fetch_failed');
            });
        });
    });
});
