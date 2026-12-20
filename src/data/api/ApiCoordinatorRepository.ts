import type { CoordinatorRepository } from '../repositories/CoordinatorRepository';
import type { Coordinator, CoordinatorInput } from '../types';
import type { ApiClient } from './ApiClient';
import { mapApiCoordinator, toApiCoordinatorBody } from './mappers';
import type { ApiCoordinator } from './types';
import { assertOwnerWrite } from './writeAccess';

export class ApiCoordinatorRepository implements CoordinatorRepository {
  private readonly client: ApiClient;
  private readonly canWrite: boolean;

  constructor(client: ApiClient, canWrite: boolean) {
    this.client = client;
    this.canWrite = canWrite;
  }

  async list(): Promise<Coordinator[]> {
    const dtos = await this.client.get<ApiCoordinator[]>('/api/coordinators');
    return (Array.isArray(dtos) ? dtos : []).map(mapApiCoordinator);
  }

  async create(input: CoordinatorInput): Promise<Coordinator> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiCoordinator>(
      '/api/coordinators',
      toApiCoordinatorBody(input),
    );
    return mapApiCoordinator(dto);
  }

  async update(id: string, input: CoordinatorInput): Promise<Coordinator> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.put<ApiCoordinator>(
      `/api/coordinators/${encodeURIComponent(id)}`,
      toApiCoordinatorBody(input),
    );
    return mapApiCoordinator(dto);
  }

  async delete(id: string): Promise<void> {
    assertOwnerWrite(this.canWrite);
    await this.client.delete<{ ok: boolean }>(`/api/coordinators/${encodeURIComponent(id)}`);
  }
}
