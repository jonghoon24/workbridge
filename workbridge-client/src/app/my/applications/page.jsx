'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import Card from '@/components/ui/Card';
import Badge, { StatusPill, statusLabels } from '@/components/ui/Badge';
import PageLoader from '@/components/ui/PageLoader';
import EmptyState from '@/components/ui/EmptyState';
import { BriefcaseIcon } from '@/components/ui/Icons';
import { formatDate } from '@/lib/format';
import { toUserMessage } from '@/lib/errorMessages';

// 지원 상태 탭. null은 전체. 지원 목록 API가 페이지 없이 전부 돌려주므로 클라이언트에서 거른다.
const STATUS_TABS = [null, 'PENDING', 'ACCEPTED', 'REJECTED'];

const EMPTY_TAB_TITLES = {
  PENDING: '검토 중인 지원이 없습니다',
  ACCEPTED: '수락된 지원이 없습니다',
  REJECTED: '거절된 지원이 없습니다',
};

const tabId = (status) => `application-tab-${status || 'ALL'}`;
const PANEL_ID = 'application-tabpanel';

function StatusTabs({ selected, counts, onSelect }) {
  const tabRefs = useRef([]);

  const handleKeyDown = (e, index) => {
    const offset = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    let next;
    if (offset) next = (index + offset + STATUS_TABS.length) % STATUS_TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = STATUS_TABS.length - 1;
    else return;
    e.preventDefault();
    onSelect(STATUS_TABS[next]);
    tabRefs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label="지원 상태" className="-mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-gray-200 px-4 sm:mx-0 sm:px-0">
      {STATUS_TABS.map((status, index) => {
        const active = status === selected;
        return (
          <button
            key={tabId(status)}
            ref={(el) => { tabRefs.current[index] = el; }}
            type="button"
            role="tab"
            id={tabId(status)}
            aria-selected={active}
            aria-controls={PANEL_ID}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(status)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={`-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1 ${
              active
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
            }`}
          >
            {status ? statusLabels[status] : '전체'}
            <span className={`rounded-full px-1.5 text-xs ${active ? 'bg-primary-50 text-primary-700' : 'bg-gray-100 text-gray-500'}`}>
              {counts[status || 'ALL']}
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
  const [status, setStatus] = useState(null);

  const counts = useMemo(() => {
    const result = { ALL: applications.length, PENDING: 0, ACCEPTED: 0, REJECTED: 0 };
    applications.forEach((app) => {
      if (app.status in result) result[app.status] += 1;
    });
    return result;
  }, [applications]);

  const visible = useMemo(
    () => (status ? applications.filter((app) => app.status === status) : applications),
    [applications, status],
  );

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
          <StatusTabs selected={status} counts={counts} onSelect={setStatus} />
          <div role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(status)}>
            {visible.length === 0 ? (
              <EmptyState icon={BriefcaseIcon} title={EMPTY_TAB_TITLES[status]} />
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
