'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import Card from '@/components/ui/Card';
import Badge, { StatusPill } from '@/components/ui/Badge';
import PageLoader from '@/components/ui/PageLoader';
import EmptyState from '@/components/ui/EmptyState';
import { BriefcaseIcon } from '@/components/ui/Icons';
import { formatDate } from '@/lib/format';
import { toUserMessage } from '@/lib/errorMessages';

// 상태 탭. 라벨은 Badge의 지원 상태 문구와 같다. 서버 필터·페이지네이션은 #50에서 정한다.
const STATUS_TABS = [
  { key: 'ALL', label: '전체' },
  { key: 'PENDING', label: '검토 중', empty: '검토 중인 지원이 없습니다' },
  { key: 'ACCEPTED', label: '수락됨', empty: '수락된 지원이 없습니다' },
  { key: 'REJECTED', label: '거절됨', empty: '거절된 지원이 없습니다' },
];

// 밑줄 기준선은 border 대신 안쪽 그림자로 그린다. 탭의 2px 밑줄이 그 위에 겹쳐도 넘치지 않아 스크롤이 생기지 않는다.
// 좁은 화면에서는 네 탭이 폭을 나눠 가져 한 줄에 들어간다.
function StatusTabs({ current, counts, onChange }) {
  return (
    <div
      role="tablist"
      aria-label="지원 상태"
      className="mb-6 flex shadow-[inset_0_-1px_0_theme(colors.gray.200)] sm:gap-1"
    >
      {STATUS_TABS.map(({ key, label }) => {
        const selected = key === current;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            id={`application-tab-${key}`}
            aria-selected={selected}
            aria-controls="application-tabpanel"
            onClick={() => onChange(key)}
            className={`flex flex-1 items-center justify-center gap-1 whitespace-nowrap border-b-2 px-1 py-2 text-sm font-medium transition-colors sm:flex-none sm:gap-1.5 sm:px-3 ${
              selected
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
            }`}
          >
            {label}
            {/* 접근 가능한 이름이 '검토 중 2'처럼 띄어 읽히게 한다. flex 안의 공백이라 화면 간격은 gap이 정한다. */}
            {' '}
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs ${
                selected ? 'bg-primary-50 text-primary-700' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {counts[key]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function MyApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('ALL');

  const counts = useMemo(() => {
    const result = { ALL: applications.length, PENDING: 0, ACCEPTED: 0, REJECTED: 0 };
    applications.forEach((app) => {
      if (app.status in result) result[app.status] += 1;
    });
    return result;
  }, [applications]);
  const visible = tab === 'ALL' ? applications : applications.filter((app) => app.status === tab);
  const currentTab = STATUS_TABS.find(({ key }) => key === tab);

  useEffect(() => {
    useAuthStore.getState().initAuth();
    api.get('/api/users/me/applications')
      .then(({ data }) => setApplications(data))
      .catch((err) => setError(toUserMessage(err, '지원 현황을 불러오지 못했습니다.', {
        codes: { FORBIDDEN_ROLE: '지원 현황은 프리랜서 회원만 볼 수 있습니다.' },
      })))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl sm:text-[28px] font-bold text-gray-900 mb-6">내 지원 현황</h1>

      {error ? (
        <EmptyState tone="error" title={error} />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={BriefcaseIcon}
          title="아직 지원한 프로젝트가 없습니다"
          action={(
            <Link href="/projects" className="text-primary-600 hover:text-primary-700 font-semibold">
              프로젝트 찾기 →
            </Link>
          )}
        />
      ) : (
        <>
          <StatusTabs current={tab} counts={counts} onChange={setTab} />
          <div id="application-tabpanel" role="tabpanel" aria-labelledby={`application-tab-${tab}`}>
            {visible.length === 0 ? (
              <EmptyState icon={BriefcaseIcon} title={currentTab.empty} />
            ) : (
              <div className="space-y-4">
                {visible.map((app) => (
                  <Card key={app.id} data-testid="application-card" className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Link href={`/projects/${app.project?.id}`} className="font-medium text-gray-900 hover:text-primary-600">
                            {app.project?.title}
                          </Link>
                          <Badge variant={app.status}>{app.status}</Badge>
                          {app.contract?.status === 'CANCELLED' && <StatusPill tone="gray">계약 철회</StatusPill>}
                        </div>
                        <p className="text-sm text-gray-500">
                          {app.project?.category} · {app.project?.client?.companyName || app.project?.client?.name}
                        </p>
                        <p className="text-sm text-gray-600 mt-2 line-clamp-2">{app.coverLetter}</p>
                        {app.contract?.id && (
                          <Link href={`/contracts/${app.contract.id}`} className="inline-block mt-3 text-sm text-primary-600 hover:text-primary-700 font-medium">
                            계약서 보기 →
                          </Link>
                        )}
                        {app.canReapply && (
                          <p className="mt-3 text-sm text-gray-600">
                            의뢰인이 다시 모집하고 있습니다.{' '}
                            <Link href={`/projects/${app.project?.id}`} className="text-primary-600 hover:text-primary-700 font-medium">
                              다시 지원하기 →
                            </Link>
                          </p>
                        )}
                      </div>
                      <div className="text-right ml-4">
                        <p className="text-sm font-medium text-gray-900">
                          {app.expectedRate?.toLocaleString()}원
                        </p>
                        <p className="text-xs text-gray-500">{app.expectedDuration}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {formatDate(app.createdAt)}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
