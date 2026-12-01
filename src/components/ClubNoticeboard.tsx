import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useClubApi } from "../context/ClubApiContext";
import { useLanguage } from "../i18n/useLanguage";
import { hasElements } from "../utils/guards";
import { type NoticeboardPost, noticeDate, noticeLink } from "../utils/noticeboard";

/**
 * A Circle's noticeboard on its lobby page: news, schedules and results the
 * Circle posted for all its players (promos.noticeboard). Hidden when the
 * Circle has it off, has nothing up, or its service doesn't have one yet.
 */
export const ClubNoticeboard: React.FC<{ handle: string; className: string }> = ({ handle, className }) => {
    const api = useClubApi();
    const { t, language } = useLanguage();
    const [posts, setPosts] = useState<NoticeboardPost[]>([]);

    useEffect(() => {
        if (!api) return;
        let live = true;
        api.getClubNoticeboard(handle, language).then(
            res => live && setPosts(res.enabled ? res.posts : []),
            () => live && setPosts([])
        );
        return () => {
            live = false;
        };
    }, [api, handle, language]);

    if (!hasElements(posts)) return null;
    return (
        <section className={`${className} p-5 space-y-3`} data-testid="club-noticeboard" aria-label={t("club.noticeboard")}>
            <div className="font-semibold text-white">📌 {t("club.noticeboard")}</div>
            <ul className="space-y-3">
                {posts.map(post => {
                    const link = noticeLink(post);
                    return (
                        <li key={post.id} className="rounded-lg border border-gray-800 bg-black/20 overflow-hidden">
                            {post.image && <img src={post.image} alt="" className="w-full max-h-48 object-cover" />}
                            <div className="p-3 space-y-1">
                                <div className="flex items-baseline justify-between gap-3">
                                    {post.headline && (
                                        <h3 dir="auto" className="text-sm font-semibold text-white">
                                            {post.headline}
                                        </h3>
                                    )}
                                    <span className="ml-auto shrink-0 text-[11px] text-gray-500">{noticeDate(post.at, language)}</span>
                                </div>
                                <p dir="auto" className="whitespace-pre-line break-words text-sm text-gray-200">
                                    {post.text}
                                </p>
                                {link && (
                                    <Link to={link} className="inline-block text-sm text-violet-300 hover:text-violet-200">
                                        {t("club.openTable")} →
                                    </Link>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};
