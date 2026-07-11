package com.pinet.feature.report.provider;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.web.util.HtmlUtils;

final class NaverReportSummaryParser {

    private static final Pattern SUMMARY_BLOCK = Pattern.compile(
            "class=[\\\"']view_cnt[\\\"'][^>]*>([\\s\\S]*?)(?:<!--\\s*원문보기버튼|</td>)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern SUMMARY_PARAGRAPH = Pattern.compile(
            "<p[^>]*>([\\s\\S]*?)</p>",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern LINE_BREAK = Pattern.compile("<br\\s*/?>", Pattern.CASE_INSENSITIVE);

    private NaverReportSummaryParser() {
    }

    static List<String> extract(String html) {
        Matcher block = SUMMARY_BLOCK.matcher(html);
        if (!block.find()) return List.of();

        List<String> segments = new ArrayList<>();
        Matcher paragraph = SUMMARY_PARAGRAPH.matcher(block.group(1));
        while (paragraph.find()) segments.addAll(textSegments(paragraph.group(1)));
        if (segments.isEmpty()) segments.addAll(textSegments(block.group(1)));
        if (segments.isEmpty()) return List.of();

        Set<String> selected = new LinkedHashSet<>();
        selected.add(segments.getFirst());
        List<SummarySentence> candidates = new ArrayList<>();
        int index = 0;
        for (String segment : segments.subList(1, segments.size())) {
            for (String sentence : segment.split("(?<=[.!?])\\s+")) {
                String cleaned = cleanLine(sentence);
                if (cleaned.length() < 20 || cleaned.length() > 260) continue;
                candidates.add(new SummarySentence(index++, summaryScore(cleaned), cleaned));
            }
        }
        candidates.stream()
                .sorted(Comparator.comparingInt(SummarySentence::score).reversed()
                        .thenComparingInt(SummarySentence::index))
                .limit(4)
                .sorted(Comparator.comparingInt(SummarySentence::index))
                .map(SummarySentence::text)
                .forEach(selected::add);
        return List.copyOf(selected);
    }

    private static List<String> textSegments(String html) {
        String withLines = LINE_BREAK.matcher(html == null ? "" : html).replaceAll("\n");
        String text = HtmlUtils.htmlUnescape(withLines.replaceAll("<[^>]+>", " "));
        List<String> segments = new ArrayList<>();
        for (String line : text.split("[\\r\\n]+")) {
            String cleaned = cleanLine(line);
            if (!cleaned.isBlank()) segments.add(cleaned);
        }
        return segments;
    }

    private static String cleanLine(String value) {
        return (value == null ? "" : value)
                .replace('\u00a0', ' ')
                .replaceFirst("^[\\s:;·•→▶-]+", "")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private static int summaryScore(String sentence) {
        int score = 0;
        if (sentence.matches(".*(KOSPI|KOSDAQ|코스피|코스닥).*")) score += 6;
        if (sentence.matches(".*(매출액|영업이익|순이익|EPS).*")) score += 5;
        if (sentence.matches(".*(전망|예상|추정|가이던스).*")) score += 4;
        if (sentence.matches(".*(목표주가|투자의견|상향|하향|유지).*")) score += 3;
        if (sentence.matches(".*(가격|출하|수요|점유율|수익성|수급|외국인).*")) score += 2;
        if (sentence.matches(".*(부담|우려|부진|리스크|적자|변동성).*")) score += 2;
        return score;
    }

    private record SummarySentence(int index, int score, String text) {
    }
}
