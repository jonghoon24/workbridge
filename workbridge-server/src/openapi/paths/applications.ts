import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';

import { z } from '../../lib/zod';
import { applicationCreateBody, applicationDecisionBody } from '../../schemas/applications';
import {
  ACTIVE_USER,
  AUTHENTICATED,
  bearer,
  cause,
  COMPLETE_PROFILE,
  created,
  errors,
  invalid,
  jsonBody,
  NOT_OWNER,
  ok,
  pathParams,
  role,
} from '../common';
import { application, applicationDecision, projectApplication } from '../responses/applications';

const tags = ['Applications'];

export function registerApplicationPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'post',
    path: '/api/projects/{id}/applications',
    operationId: 'apply',
    tags,
    summary: '프로젝트에 지원(프리랜서)',
    description:
      '모집 중(`OPEN`)인 프로젝트에만. 의뢰인에게 알린다. 응답 전에 프로젝트 수명주기 스윕을 돌린다(행을 쓴다). '
      + '프로젝트마다 한 번 지원한다. 예외로, 철회된 계약으로 끝난 이전 모집 회차에서 거절된 지원자는 다시 열린 모집에 '
      + '다시 지원할 수 있고, 그 지원 행이 새 내용의 대기 지원으로 바뀐다(같은 `id`, `createdAt`은 다시 지원한 시각).',
    security: bearer,
    request: { params: pathParams({ id: '프로젝트 ID' }), body: jsonBody(applicationCreateBody) },
    responses: {
      201: created(application),
      ...errors(
        invalid(),
        cause('PROJECT_NOT_ACCEPTING_APPLICATIONS', '모집 중이 아님(마감이 지난 프로젝트는 스윕이 먼저 마감한다)'),
        ACTIVE_USER,
        role('FREELANCER'),
        COMPLETE_PROFILE,
        cause('PROJECT_NOT_FOUND', '없거나 삭제된 프로젝트, 또는 의뢰인이 삭제된 프로젝트'),
        cause('APPLICATION_ALREADY_EXISTS', '이미 지원함(다시 지원할 수 있는 경우가 아님)'),
      ),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/projects/{id}/applications',
    operationId: 'getApplications',
    tags,
    summary: '프로젝트의 지원자(소유 의뢰인)',
    description: '최신순. 마감된 프로젝트라면 대기 중인 지원을 먼저 거절로 바꾼다(행을 쓴다).',
    security: bearer,
    request: { params: pathParams({ id: '프로젝트 ID' }) },
    responses: {
      200: ok(z.array(projectApplication)),
      ...errors(AUTHENTICATED, role('CLIENT'), NOT_OWNER, cause('PROJECT_NOT_FOUND', '없거나 삭제된 프로젝트')),
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/projects/{projectId}/applications/{appId}',
    operationId: 'updateApplication',
    tags,
    summary: '지원 수락·거절(소유 의뢰인)',
    description:
      '대기 중인 지원만. 수락은 모집 중인 프로젝트에서만 되고, 먼저 프로젝트 수명주기 스윕을 돌린다(행을 쓴다). 수락하면 한 트랜잭션에서 다른 대기 지원 거절, 계약과 기본 마일스톤(30일 뒤 마감) 생성, '
      + '프로젝트 마감, 알림, 대화방 생성까지 하고 `{ application, contract }`를 준다. 거절하면 지원 하나를 준다.',
    security: bearer,
    request: {
      params: pathParams({ projectId: '프로젝트 ID', appId: '지원 ID' }),
      body: jsonBody(applicationDecisionBody),
    },
    responses: {
      200: ok(applicationDecision, '수락이면 `{ application, contract }`, 거절이면 지원'),
      ...errors(
        invalid(),
        ACTIVE_USER,
        role('CLIENT'),
        NOT_OWNER,
        cause('PROJECT_NOT_FOUND', '없거나 삭제된 프로젝트'),
        cause('APPLICATION_NOT_FOUND', '이 프로젝트의 지원이 아님, 지원자가 탈퇴했거나 삭제됨(수락 도중 포함)'),
        cause('PROJECT_NOT_RECRUITING', '수락하려는데 프로젝트가 모집 중(`OPEN`, 마감 전)이 아님'),
        cause('APPLICATION_ALREADY_PROCESSED', '대기 중이 아님'),
        cause('CONTRACT_ALREADY_EXISTS', '동시에 다른 지원이 수락됨'),
      ),
    },
  });
}
