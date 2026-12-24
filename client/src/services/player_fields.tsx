import { createAxios, handleRequestError } from './adapter';
import type { FieldInsertable, SaveFieldsInsertable } from '../interfaces/player_fields';

export async function updatePlayerFields(
    tournament_id: number,
    fields: FieldInsertable[]
  ) {
    try {
      const axiosInstance = await createAxios();
      const body: SaveFieldsInsertable = {
        fields: fields.map((f, idx) => ({
          key:      f.key,
          label:    f.label,
          include:  f.include,
          import_required: f.import_required !== false,
          type:     f.type,
          options:  f.options,
          position: idx,
        })),
      };
      return await axiosInstance.put(
        `tournaments/${tournament_id}/player_fields`,
        body,
      );
    } catch (error: any) {
      handleRequestError(error);
    }
  }
