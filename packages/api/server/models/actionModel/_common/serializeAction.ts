import permissionUtils from '#server/utils/permission';
import dateUtils from '#server/utils/date';
import { CreatorInfo, EditorInfo } from '#server/models/_common/types/UserInfoTypes.d';
import Action from '#root/types/resources/Action.d';
import { User } from '#root/types/resources/User.d';
import ActionLocationType from '#root/types/resources/ActionLocationType.d';

const { can } = permissionUtils;
const { toTimestamp } = dateUtils;

export type ActionAddress = {
    action_address_id: number,
    address: string,
    latitude: number,
    longitude: number,
    fk_city: string,
};

// adresse ETI telle que produite par la requête SQL de getHistory (coordonnées au format « lat,lng »)
export type ActionEtiAddressRaw = Action['location_eti_addresses'][number] & { id: number };

export type ActionRow = {
    hid?: number,
    action_id: number,
    action_ref: string | null,
    name: string,
    started_at: string | Date,
    ended_at: string | Date | null,
    goals: string | null,
    departement_name: string,
    departement_code: string,
    region_name: string,
    region_code: string,
    location_type: ActionLocationType,
    location_other: string | null,
    addresses?: ActionAddress[],
    topics?: Array<{ uid: string, name: string }>,
    managers?: Action['managers'],
    operators?: Action['operators'],
    shantytowns?: NonNullable<Action['location_shantytowns']>,
    finances?: NonNullable<Action['finances']>,
    location_eti_addresses?: ActionEtiAddressRaw[],
    metrics?: Action['metrics'],
    indicateurs?: NonNullable<Action['indicateurs']>,
} & CreatorInfo & EditorInfo;

export default function serializeAction(action: ActionRow, user: User): Action {
    const location = {
        type: 'departement' as const,
        city: null,
        epci: null,
        departement: {
            code: action.departement_code,
            name: action.departement_name,
        },
        region: {
            code: action.region_code,
            name: action.region_name,
        },
    };

    const serializedAction: Action = {
        type: 'action',
        id: action.action_id,
        displayId: action.action_ref || (() => {
            const createdYear = new Date(action.created_at).getFullYear();
            const paddedActionId = String(action.action_id).padStart(4, '0');
            return `ID${action.departement_code}${createdYear}${paddedActionId}`;
        })(),
        name: action.name,
        started_at: toTimestamp(action.started_at),
        ended_at: toTimestamp(action.ended_at),
        goals: action.goals,
        topics: action.topics || [],
        location,
        location_type: action.location_type,
        eti: (() => {
            if (action.location_type !== 'eti') {
                return null;
            }
            // Cas 1: données depuis fetch (addresses peuplé par mergeAddresses)
            if (action.addresses && action.addresses.length > 0) {
                return action.addresses.map(addr => ({
                    id: addr.action_address_id,
                    address: addr.address,
                    latitude: addr.latitude,
                    longitude: addr.longitude,
                    citycode: addr.fk_city,
                }));
            }
            // Cas 2: données depuis getHistory (location_eti_addresses peuplé par SQL)
            if (action.location_eti_addresses && action.location_eti_addresses.length > 0) {
                return action.location_eti_addresses.map(addr => ({
                    id: addr.id,
                    address: addr.address,
                    latitude: Number.parseFloat(addr.coordinates.split(',')[0]),
                    longitude: Number.parseFloat(addr.coordinates.split(',')[1]),
                    citycode: addr.citycode,
                }));
            }
            return null;
        })(),
        location_eti_addresses: [],
        location_other: action.location_other,
        location_shantytowns: action.shantytowns || [],
        managers: action.managers || [],
        operators: action.operators || [],
        metrics: action.metrics || [],
        indicateurs: action.indicateurs || {},
        metrics_updated_at: null,
        is_active_previous_year: false,
        indicators_up_to_date_90d: false,
        indicators_up_to_date_180d: false,
        hasDihalFinancing: false,
        dihalFinancingYear: null,
        comments: [],
        created_at: action.created_at.getTime(),
        created_by: {
            id: action.creator_id,
            first_name: action.creator_first_name,
            last_name: action.creator_last_name,
            organization: {
                id: action.creator_organization_id,
                name: action.creator_organization_name,
                abbreviation: action.creator_organization_abbreviation,
            },
        },
        updated_at: action.updated_at?.getTime() || null,
        updated_by: action.editor_id === null ? null : {
            id: action.editor_id,
            first_name: action.editor_first_name,
            last_name: action.editor_last_name,
            organization: {
                id: action.editor_organization_id,
                name: action.editor_organization_name,
                abbreviation: action.editor_organization_abbreviation,
            },
        },
    };

    // Ajouter les finances uniquement si l'utilisateur a la permission
    if (can(user).do('access', 'action_finances').on(location)) {
        serializedAction.finances = action.finances || {};
    }

    return serializedAction;
}
