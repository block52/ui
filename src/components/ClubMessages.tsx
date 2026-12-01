import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { FaTimes } from "react-icons/fa";
import { useClubMessages } from "../hooks/club/useClubMessages";
import { bannerPasses, dropdownMs, messageLink } from "../utils/clubMessages";
import { ClubPosters } from "./ClubPosters";
import { t } from "../i18n";
import "./ClubMessages.css";

/** One pass of a banner. How many passes, and how long a drop-down stays, the Circle sets (promos.bannerPasses, promos.dropdownSeconds). */
const BANNER_PASS_MS = 15_000;

/** Banners from the player's clubs along the top of the lobby, drop-downs on any page, and posters when the lobby opens. */
export const ClubMessages: React.FC = () => {
    const { banner, dropdown, posters, dismiss, dismissPoster } = useClubMessages();
    const { pathname } = useLocation();
    const onTable = pathname.startsWith("/table/") && pathname !== "/table/admin";
    const bannerLink = banner ? messageLink(banner) : null;
    const dropdownLink = dropdown ? messageLink(dropdown) : null;

    const dropdownId = dropdown?.id;
    const dropdownStays = dropdown ? dropdownMs(dropdown) : 0;
    useEffect(() => {
        if (!dropdownId) return;
        const timer = setTimeout(() => dismiss(dropdownId), dropdownStays);
        return () => clearTimeout(timer);
    }, [dropdownId, dropdownStays, dismiss]);

    return (
        <>
            <ClubPosters posters={posters} dismiss={dismissPoster} />
            {banner && !onTable && (
                <div className="b52-club-banner" data-testid="club-banner">
                    <div
                        key={banner.id}
                        className="b52-club-banner__text"
                        dir="auto"
                        style={{ animationDuration: `${BANNER_PASS_MS}ms`, animationIterationCount: bannerPasses(banner) }}
                        onAnimationEnd={() => dismiss(banner.id)}
                    >
                        {bannerLink ? <Link to={bannerLink}>{banner.text}</Link> : banner.text}
                    </div>
                    <button type="button" className="b52-club-banner__close" onClick={() => dismiss(banner.id)} aria-label={t("table.close")}>
                        <FaTimes size={11} />
                    </button>
                </div>
            )}
            {dropdown && (
                <div className="b52-club-dropdown" role="status" data-testid="club-dropdown">
                    <p dir="auto" className="b52-club-dropdown__text">
                        {dropdownLink ? <Link to={dropdownLink}>{dropdown.text}</Link> : dropdown.text}
                    </p>
                    <button type="button" className="b52-club-dropdown__close" onClick={() => dismiss(dropdown.id)} aria-label={t("table.close")}>
                        <FaTimes size={12} />
                    </button>
                </div>
            )}
        </>
    );
};
