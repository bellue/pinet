package com.pinet.feature.calendar.provider;

import com.pinet.feature.calendar.domain.MarketEvent;
import com.pinet.feature.news.domain.StockNews;
import com.pinet.feature.news.provider.NaverStockNewsProvider;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

@Component
public class NewsDerivedCompanyEventProvider {

    private static final int NEWS_LIMIT = 100;
    private static final Pattern ISO_DATE = Pattern.compile("(?<!\\d)(20\\d{2})[./-](\\d{1,2})[./-](\\d{1,2})(?!\\d)");
    private static final Pattern KOREAN_DATE = Pattern.compile("(20\\d{2})년\\s*(\\d{1,2})월\\s*(\\d{1,2})일");
    private static final Pattern MONTH_DAY = Pattern.compile("(?<!\\d)(\\d{1,2})월\\s*(\\d{1,2})일");
    private static final Pattern RELATIVE_DAY = Pattern.compile("(내달|다음\\s*달|익월|이달|이번\\s*달|오는)\\s*(\\d{1,2})일");
    private static final Pattern CLOCK_TIME = Pattern.compile("(?<!\\d)([01]?\\d|2[0-3]):([0-5]\\d)(?!\\d)");
    private static final Pattern KOREAN_TIME = Pattern.compile("(오전|오후)?\\s*(\\d{1,2})시(?:\\s*(\\d{1,2})분(?!기))?");

    private static final List<EventRule> EVENT_RULES = List.of(
            new EventRule("CLINICAL", Pattern.compile("임상(?:\\s*[123]상)?\\s*(?:결과|발표|탑라인|데이터|시험|개시|진입)|FDA\\s*(?:승인|허가|심사|결정)|IND\\s*(?:승인|신청)|품목\\s*허가|학회\\s*(?:발표|공개)|초록\\s*(?:발표|공개)", Pattern.CASE_INSENSITIVE)),
            new EventRule("EARNINGS", Pattern.compile("실적\\s*(?:발표|공시|설명)|잠정\\s*실적|결산\\s*실적|어닝\\s*콜|(?:컨퍼런스|콘퍼런스)\\s*콜", Pattern.CASE_INSENSITIVE)),
            new EventRule("DIVIDEND", Pattern.compile("현금배당|분기배당|배당(?:락|기준일|지급|결정|계획|발표)")),
            new EventRule("SHAREHOLDER_MEETING", Pattern.compile("주주총회|주총|주주명부\\s*폐쇄|권리주주")),
            new EventRule("LISTING", Pattern.compile("ADR\\s*(?:상장|발행)|공모주\\s*청약|상장\\s*(?:예정|일정|승인|심사|재개)", Pattern.CASE_INSENSITIVE)),
            new EventRule("CORPORATE_ACTION", Pattern.compile("유상증자|무상증자|감자|합병|분할|주식병합|소각|공개매수")),
            new EventRule("IR", Pattern.compile("기업설명회|(?:^|[^A-Za-z])IR(?:\\s|행사|개최|일정|$)|(?:^|[^A-Za-z])NDR(?:[^A-Za-z]|$)", Pattern.CASE_INSENSITIVE))
    );

    private final NaverStockNewsProvider newsProvider;

    public NewsDerivedCompanyEventProvider(NaverStockNewsProvider newsProvider) {
        this.newsProvider = newsProvider;
    }

    public List<MarketEvent> getEvents(YearMonth month, String symbol, String stockName) {
        Map<String, MarketEvent> events = new LinkedHashMap<>();
        for (StockNews news : newsProvider.getNews(symbol, stockName, NEWS_LIMIT)) {
            String text = clean(news.title() + " " + news.summary());
            String eventType = classify(text);
            if (eventType == null) continue;
            LocalDate publishedDate = news.publishedAt().toLocalDate();
            LocalDate eventDate = findEventDate(text, publishedDate, month);
            if (eventDate == null) continue;

            MarketEvent event = new MarketEvent(
                    eventId(news, eventDate, eventType),
                    symbol,
                    stockName,
                    "KRX",
                    eventType,
                    eventTitle(eventType, news.title()),
                    null,
                    eventDate,
                    findTime(text),
                    "관련 뉴스 기반 예상 · " + sourceName(news),
                    sourceUrl(news, symbol)
            );
            events.putIfAbsent(eventDate + "|" + eventType, event);
        }
        return events.values().stream()
                .sorted(Comparator.comparing(MarketEvent::date).thenComparing(event -> nullSafe(event.time())))
                .toList();
    }

    private String classify(String text) {
        for (EventRule rule : EVENT_RULES) {
            if (rule.pattern().matcher(text).find()) return rule.eventType();
        }
        return null;
    }

    private LocalDate findEventDate(String text, LocalDate publishedDate, YearMonth targetMonth) {
        List<DateCandidate> candidates = new ArrayList<>();

        Matcher isoDate = ISO_DATE.matcher(text);
        while (isoDate.find()) addDate(candidates, isoDate.start(), isoDate.group(1), isoDate.group(2), isoDate.group(3));

        Matcher koreanDate = KOREAN_DATE.matcher(text);
        while (koreanDate.find()) addDate(candidates, koreanDate.start(), koreanDate.group(1), koreanDate.group(2), koreanDate.group(3));

        Matcher monthDay = MONTH_DAY.matcher(text);
        while (monthDay.find()) {
            LocalDate date = safeDate(publishedDate.getYear(), monthDay.group(1), monthDay.group(2));
            if (date != null && date.isBefore(publishedDate) && publishedDate.getMonthValue() - date.getMonthValue() >= 6) {
                date = date.plusYears(1);
            }
            if (date != null) candidates.add(new DateCandidate(monthDay.start(), date));
        }

        Matcher relativeDay = RELATIVE_DAY.matcher(text);
        while (relativeDay.find()) {
            String relation = relativeDay.group(1).replaceAll("\\s+", "");
            YearMonth relativeMonth = switch (relation) {
                case "내달", "다음달", "익월" -> YearMonth.from(publishedDate).plusMonths(1);
                default -> YearMonth.from(publishedDate);
            };
            int day = Integer.parseInt(relativeDay.group(2));
            if ("오는".equals(relation) && day < publishedDate.getDayOfMonth()) relativeMonth = relativeMonth.plusMonths(1);
            LocalDate date = safeDate(relativeMonth.getYear(), String.valueOf(relativeMonth.getMonthValue()), String.valueOf(day));
            if (date != null) candidates.add(new DateCandidate(relativeDay.start(), date));
        }

        return candidates.stream()
                .sorted(Comparator.comparingInt(DateCandidate::position))
                .map(DateCandidate::date)
                .filter(date -> !date.isBefore(publishedDate))
                .filter(date -> YearMonth.from(date).equals(targetMonth))
                .findFirst()
                .orElse(null);
    }

    private void addDate(List<DateCandidate> candidates, int position, String year, String month, String day) {
        LocalDate date = safeDate(Integer.parseInt(year), month, day);
        if (date != null) candidates.add(new DateCandidate(position, date));
    }

    private LocalDate safeDate(int year, String month, String day) {
        try {
            return LocalDate.of(year, Integer.parseInt(month), Integer.parseInt(day));
        } catch (DateTimeException | NumberFormatException exception) {
            return null;
        }
    }

    private String findTime(String text) {
        Matcher clock = CLOCK_TIME.matcher(text);
        if (clock.find()) return String.format("%02d:%02d", Integer.parseInt(clock.group(1)), Integer.parseInt(clock.group(2)));

        Matcher korean = KOREAN_TIME.matcher(text);
        if (!korean.find()) return null;
        int hour = Integer.parseInt(korean.group(2));
        int minute = korean.group(3) == null ? 0 : Integer.parseInt(korean.group(3));
        if (hour > 12 || minute > 59) return null;
        if ("오후".equals(korean.group(1)) && hour < 12) hour += 12;
        if ("오전".equals(korean.group(1)) && hour == 12) hour = 0;
        return String.format("%02d:%02d", hour, minute);
    }

    private String eventTitle(String eventType, String headline) {
        String title = clean(headline);
        if (!title.isBlank()) return title.length() > 90 ? title.substring(0, 89) + "…" : title;
        return switch (eventType) {
            case "EARNINGS" -> "실적 발표 예상";
            case "IR" -> "기업설명회(IR) 예상";
            case "DIVIDEND" -> "배당 관련 일정 예상";
            case "SHAREHOLDER_MEETING" -> "주주총회 예상";
            case "CLINICAL" -> "임상·허가 관련 일정 예상";
            case "LISTING" -> "상장 관련 일정 예상";
            default -> "주요 경영 일정 예상";
        };
    }

    private String eventId(StockNews news, LocalDate date, String eventType) {
        String newsId = clean(news.id());
        if (newsId.isBlank()) newsId = Integer.toUnsignedString((news.title() + news.sourceUrl()).hashCode());
        return "news-schedule-" + newsId + '-' + date + '-' + eventType.toLowerCase();
    }

    private String sourceUrl(StockNews news, String symbol) {
        String url = clean(news.sourceUrl());
        return url.isBlank() ? "https://m.stock.naver.com/domestic/stock/" + symbol + "/news" : url;
    }

    private String sourceName(StockNews news) {
        String source = clean(news.source());
        return source.isBlank() ? "언론 보도" : source;
    }

    private String clean(String value) {
        return value == null ? "" : value.replaceAll("\\s+", " ").trim();
    }

    private String nullSafe(String value) {
        return value == null ? "" : value;
    }

    private record EventRule(String eventType, Pattern pattern) {
    }

    private record DateCandidate(int position, LocalDate date) {
    }
}
