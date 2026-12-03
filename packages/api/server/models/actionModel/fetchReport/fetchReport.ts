import { sequelize } from '#db/sequelize';
import { QueryTypes } from 'sequelize';
import { WhereClauseGroup } from '#server/models/_common/types/Where.d';
import enrichWhere from '../fetch/enrichWhere';
import metricsVersionKey from '../_common/metricsVersionKey';
import { ActionReportRow } from '#root/types/resources/Action.d';
import buildReportFilters from './buildReportFilters';
import { ReportFilters } from './ReportFilters.d';

/**
 * Adapte une clause de permission à la requête principale, où les départements et régions portent les alias d et r.
 *
 * @param clause Clause SQL écrite avec les noms de table `departements` et `regions`
 * @returns La clause réécrite avec les alias `d` et `r`
 */
function toMainQueryAliases(clause: string): string {
    return clause.replaceAll('departements.code', 'd.code').replaceAll('regions.code', 'r.code');
}

export default function fetchReport(
    requestedYear: number,
    actionClauseGroup: WhereClauseGroup = {},
    financeClauseGroup: WhereClauseGroup | null = {},
    filters: ReportFilters = {},
    now: Date = new Date(),
): Promise<ActionReportRow[]> {
    const where: string[] = [];
    const replacements: Record<string, unknown> = { annee: requestedYear };
    const versionKey = metricsVersionKey('action_metrics', 'metrics_version');
    const versionJoin = 'LEFT JOIN action_metrics_versions AS metrics_version ON action_metrics.fk_version = metrics_version.action_metrics_version_id';

    // Ajouter les filtres territoriaux pour les actions
    enrichWhere(where, replacements, actionClauseGroup, 'action');

    // Construire la clause WHERE pour les actions
    // Remplacer les noms de tables par leurs alias utilisés dans la requête SQL
    const actionWhereClause = where.length > 0
        ? `AND ${toMainQueryAliases(where.join(' AND '))}`
        : '';

    // Filtres de la liste (fragments joints par AND, remplacements nommés préfixés par filter_)
    const reportFilters = buildReportFilters(filters, now);
    Object.assign(replacements, reportFilters.replacements);
    const mainFilters: string[] = [...reportFilters.where];

    // Restrictions de financement : un filtre sur le financement DIHAL ne doit rien révéler au-delà des droits
    const hasDihalFilter = (filters.dihalFinancing?.length ?? 0) > 0;
    const financeWhere: string[] = [];
    if (financeClauseGroup !== null) {
        enrichWhere(financeWhere, replacements, financeClauseGroup, 'finance');
    }
    const financeMainClause = financeWhere.length > 0 ? toMainQueryAliases(financeWhere.join(' AND ')) : null;

    if (hasDihalFilter) {
        if (financeClauseGroup === null) {
            mainFilters.push('FALSE');
        } else if (financeMainClause !== null) {
            mainFilters.push(financeMainClause);
        }
    }
    const filtersWhereClause = mainFilters.length > 0 ? `AND ${mainFilters.join(' AND ')}` : '';

    // Financée par la DIHAL : au moins une ligne dedie, toute année (NULL sans accès aux financements)
    const dihalExists = `EXISTS (
            SELECT 1 FROM action_finances
            WHERE action_finances.fk_action = actions.action_id
            AND action_finances.fk_action_finance_type = 'dedie'
        )`;
    let hasDihalFinancingColumn: string;
    if (financeClauseGroup === null) {
        hasDihalFinancingColumn = 'NULL::boolean AS "has_dihal_financing"';
    } else if (financeMainClause !== null) {
        hasDihalFinancingColumn = `CASE WHEN ${financeMainClause} THEN ${dihalExists} ELSE NULL END AS "has_dihal_financing"`;
    } else {
        hasDihalFinancingColumn = `${dihalExists} AS "has_dihal_financing"`;
    }

    // Construire la CTE finances selon les permissions
    let financesCTE: string;
    if (financeClauseGroup === null) {
        // Pas d'accès aux financements : retourner des NULL
        financesCTE = `finances AS (
            SELECT
                NULL::integer as "action_id",
                NULL::integer as "Année",
                NULL::numeric as "finance_etatique",
                NULL::numeric as "finance_dedie",
                NULL::numeric as "finance_collectivite",
                NULL::numeric as "finance_europeen",
                NULL::numeric as "finance_prive",
                NULL::numeric as "finance_autre",
                NULL::numeric as "depense_finance_etatique",
                NULL::numeric as "depense_finance_dedie",
                NULL::numeric as "depense_finance_collectivite",
                NULL::numeric as "depense_finance_europeen",
                NULL::numeric as "depense_finance_prive",
                NULL::numeric as "depense_finance_autre",
                NULL::boolean as "financee_dihal"
            WHERE FALSE
        )`;
    } else {
        // Construire les filtres pour les financements (financeWhere est déjà construit plus haut)
        const financeWhereClause = financeWhere.length > 0 ? `AND ${financeWhere.join(' AND ')}` : '';

        financesCTE = `finances AS
        (
            SELECT
            af.fk_action as "action_id",
            af."year" as "Année",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'etatique' THEN af.amount ELSE 0 END), 0) as "finance_etatique",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'dedie' THEN af.amount ELSE 0 END), 0) as "finance_dedie",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'collectivite' THEN af.amount ELSE 0 END), 0) as "finance_collectivite",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'europeen' THEN af.amount ELSE 0 END), 0) as "finance_europeen",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'prive' THEN af.amount ELSE 0 END), 0) as "finance_prive",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'autre' THEN af.amount ELSE 0 END), 0) as "finance_autre",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'etatique' THEN af.real_amount ELSE 0 END), 0) as "depense_finance_etatique",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'dedie' THEN af.real_amount ELSE 0 END), 0) as "depense_finance_dedie",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'collectivite' THEN af.real_amount ELSE 0 END), 0) as "depense_finance_collectivite",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'europeen' THEN af.real_amount ELSE 0 END), 0) as "depense_finance_europeen",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'prive' THEN af.real_amount ELSE 0 END), 0) as "depense_finance_prive",
            NULLIF(SUM(CASE WHEN af.fk_action_finance_type = 'autre' THEN af.real_amount ELSE 0 END), 0) as "depense_finance_autre",
            BOOL_OR(af.fk_action_finance_type = 'dedie') as "financee_dihal"
        FROM
            action_finances af
        LEFT JOIN actions ON af.fk_action = actions.action_id
        LEFT JOIN departements ON actions.fk_departement = departements.code
        LEFT JOIN regions ON departements.fk_region = regions.code
        WHERE
            af."year" = :annee::integer
            ${financeWhereClause}
        GROUP BY
        1, 2
        )`;
    }

    return sequelize.query<ActionReportRow>(
        `WITH
        last_comments AS (
            WITH actioncomments AS (
                SELECT
                    ac.fk_action,
                    ac.description,
                    ac.created_at AS "last_comment_date"
                FROM
                    action_comments ac
                WHERE 
                    ac.created_at = (
                        SELECT 
                            MAX(ac2.created_at)
                        FROM
                            action_comments ac2
                        WHERE
                            ac2.fk_action = ac.fk_action
                    )
            )
            SELECT
                fk_action,
                description,
                last_comment_date
            FROM
                actioncomments
        ),
        actioncomments AS (
            SELECT 
                ac.fk_action,
                array_agg(TO_CHAR(ac.created_at, 'DD/MM/YYYY') || ' - ' || ac.description) AS "description"
            FROM 
                action_comments ac 
            WHERE 
                TO_CHAR(ac.created_at, 'YYYY') = :annee::varchar
            GROUP BY
                ac.fk_action
        ),
        ${financesCTE},
        metrics AS
        (
            WITH ranked_metrics AS (
                SELECT
                    action_metrics.fk_action AS action_id,
                    action_metrics.date,
                    action_metrics.nombre_personnes,
                    action_metrics.nombre_menages,
                    action_metrics.nombre_femmes,
                    action_metrics.nombre_mineurs,
                    action_metrics.sante_nombre_personnes,
                    action_metrics.travail_nombre_personnes,
                    action_metrics.travail_nombre_femmes,
                    action_metrics.hebergement_nombre_personnes,
                    action_metrics.hebergement_nombre_menages,
                    action_metrics.logement_nombre_personnes,
                    action_metrics.logement_nombre_menages,
                    action_metrics.created_at,
                    RANK() OVER(
                        PARTITION BY action_metrics.fk_action
                        ORDER BY ${versionKey} DESC
                    ) AS rank
                FROM action_metrics
                ${versionJoin}
                WHERE
                TO_CHAR(action_metrics.date, 'YYYY') = :annee::varchar
            )
            SELECT *
                FROM ranked_metrics
                WHERE rank = 1
        ),
        metrics_last_update AS
        (
            SELECT
                action_metrics.fk_action AS action_id,
                MAX(${versionKey}) AS last_metrics_update
            FROM action_metrics
            ${versionJoin}
            GROUP BY action_metrics.fk_action
        ),
        scolarmetrics AS
        (
            WITH ranked_metrics AS (
                SELECT
                    action_metrics.fk_action AS action_id,
                    action_metrics.date,
                    action_metrics.scolaire_mineurs_moins_de_trois_ans,
                    action_metrics.scolaire_mineurs_trois_ans_et_plus,
                    action_metrics.scolaire_mediation_moins_de_trois_ans,
                    action_metrics.scolaire_mediation_trois_ans_et_plus,
                    action_metrics.scolaire_nombre_maternelle,
                    action_metrics.scolaire_nombre_elementaire,
                    action_metrics.scolaire_nombre_college,
                    action_metrics.scolaire_nombre_lycee,
                    action_metrics.scolaire_nombre_autre,
                    action_metrics.scolaire_mineur_scolarise_dans_annee,
                    action_metrics.created_at,
                    RANK() OVER(
                        PARTITION BY action_metrics.fk_action
                        ORDER BY action_metrics.date DESC, ${versionKey} DESC
                    ) AS rank
                FROM 
                action_metrics
                ${versionJoin}
                WHERE
                (
                    action_metrics.scolaire_mineurs_moins_de_trois_ans IS NOT NULL OR
                    action_metrics.scolaire_mineurs_trois_ans_et_plus IS NOT NULL OR
                    action_metrics.scolaire_mediation_moins_de_trois_ans IS NOT NULL OR
                    action_metrics.scolaire_mediation_trois_ans_et_plus IS NOT NULL OR
                    action_metrics.scolaire_nombre_maternelle IS NOT NULL OR
                    action_metrics.scolaire_nombre_elementaire IS NOT NULL OR
                    action_metrics.scolaire_nombre_college IS NOT NULL OR
                    action_metrics.scolaire_nombre_lycee IS NOT NULL OR
                    action_metrics.scolaire_nombre_autre IS NOT NULL OR
                    action_metrics.scolaire_mineur_scolarise_dans_annee IS NOT NULL
                )
                AND
                    action_metrics.date <= TO_DATE(:annee || '-09-01', 'YYYY-MM-DD') + INTERVAL '1 year'
                AND
                action_metrics.date > TO_DATE(:annee || '-12-31', 'YYYY-MM-DD') - INTERVAL '1 year'
            )
            SELECT *
            FROM ranked_metrics
            WHERE rank = 1
        ),
        actiontopics AS (
            SELECT
                fk_action,
                array_agg(name) AS topics
            FROM
                action_topics
            LEFT JOIN
                topics ON topics.uid = action_topics.fk_topic
            GROUP BY
                fk_action
        ),
        principal_operator AS (
            SELECT
                ao.fk_action,
                COALESCE(NULLIF(org.abbreviation, ''), org."name") AS operator_name
            FROM
                action_operators ao
            INNER JOIN
                users u ON u.user_id = ao.fk_user
            INNER JOIN
                organizations org ON org.organization_id = u.fk_organization
            WHERE
                ao.is_principal = true
        ),
        operators_by_action AS (
            SELECT
                fk_action,
                array_agg(DISTINCT organizations."name") AS operators
            FROM
                action_operators
            LEFT JOIN
                users ON users.user_id = action_operators.fk_user
            LEFT JOIN
                organizations ON organizations.organization_id = users.fk_organization
            GROUP BY
                fk_action
        )
    SELECT
        d.code AS "departement_code",
        d.name AS "departement_name",
        r.code AS "region_code",
        r.name AS "region_name",
        actions.action_id,
        actions.started_at AS "started_on",
        actions.ended_at AS "ended_on",
        po.operator_name AS "operator_name",
        actions."name" AS "project_name",
        CASE
            WHEN po.operator_name IS NOT NULL
                THEN po.operator_name || ' - ' || actions."name"
            ELSE actions."name"
        END AS "action_name",
        TO_CHAR(started_at, 'DD/MM/YYYY') AS "started_at",
        TO_CHAR(ended_at, 'DD/MM/YYYY') AS "ended_at",
        CASE actions.location_type
            WHEN 'eti' THEN 'Espace temporaire d''accompagnement'
            WHEN 'logement' THEN 'Dans le logement'
            WHEN 'sur_site' THEN 'Sur site'
            WHEN 'autre' THEN 'Autre (hébergement, permanence, rue)'
            ELSE 'Non communiqué'
        END AS "location_type",
        topics,
        operators,
        actions.goals,
        m.nombre_personnes,
        m.nombre_menages,
        m.nombre_femmes,
        m.nombre_mineurs,
        m.sante_nombre_personnes,
        m.travail_nombre_personnes,
        m.travail_nombre_femmes,
        m.hebergement_nombre_personnes,
        m.hebergement_nombre_menages,
        m.logement_nombre_personnes,
        m.logement_nombre_menages,
        sm.scolaire_mineurs_moins_de_trois_ans,
        sm.scolaire_mineurs_trois_ans_et_plus,
        sm.scolaire_mediation_moins_de_trois_ans,
        sm.scolaire_mediation_trois_ans_et_plus,
        sm.scolaire_nombre_maternelle,
        sm.scolaire_nombre_elementaire,
        sm.scolaire_nombre_college,
        sm.scolaire_nombre_lycee,
        sm.scolaire_nombre_autre,
        sm.scolaire_mineur_scolarise_dans_annee,
        fi.finance_etatique,
        fi.finance_dedie,
        fi.financee_dihal,
        ${hasDihalFinancingColumn},
        fi.finance_collectivite,
        fi.finance_europeen,
        fi.finance_prive,
        fi.finance_autre,
        fi.depense_finance_etatique,
        fi.depense_finance_dedie,
        fi.depense_finance_collectivite,
        fi.depense_finance_europeen,
        fi.depense_finance_prive,
        fi.depense_finance_autre,
        cm.description AS "comments",
        cm2.description AS "last_comment",
        cm2.last_comment_date AS "last_comment_date",
        actions.updated_at AS "last_update",
        mlu.last_metrics_update AS "metrics_updated_at"
    FROM 
        actions
    LEFT JOIN
        departements d ON d.code = actions.fk_departement 
    LEFT JOIN
        regions r ON r.code = d.fk_region 
    LEFT JOIN
        actiontopics at ON at.fk_action = actions.action_id
    LEFT JOIN
        operators_by_action ao ON ao.fk_action = actions.action_id
    LEFT JOIN
        metrics m ON m.action_id = actions.action_id 
    LEFT JOIN
        scolarmetrics sm ON sm.action_id = actions.action_id
    LEFT JOIN
        actioncomments cm ON cm.fk_action = actions.action_id
    LEFT JOIN
        last_comments cm2 ON cm2.fk_action = actions.action_id
    LEFT JOIN
        finances fi ON fi.action_id = actions.action_id
    LEFT JOIN
        metrics_last_update mlu ON mlu.action_id = actions.action_id
    LEFT JOIN
        principal_operator po ON po.fk_action = actions.action_id
    WHERE
        actions.started_at <= TO_DATE(:annee::varchar || '-12-31', 'YYYY-MM-DD')
    AND
        (actions.ended_at IS NULL OR actions.ended_at >=  TO_DATE(:annee::varchar || '-01-01', 'YYYY-MM-DD'))
        ${actionWhereClause}
        ${filtersWhereClause}
    ORDER BY
        actions.action_id ;`,
        {
            type: QueryTypes.SELECT,
            replacements,
        },
    );
}
