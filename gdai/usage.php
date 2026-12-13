<?php
declare(strict_types=1);

require_once __DIR__.'/store.php';
require_once __DIR__.'/models.php';

function gdai_usage_bucket(): array
{
    return ['jobs'=>0, 'spent'=>0.0, 'known'=>0, 'estimate'=>0.0, 'estimated'=>0, 'unknown'=>0,
        'done'=>0, 'failed'=>0, 'open'=>0];
}

function gdai_count_usage(array &$bucket, array $job): void
{
    $bucket['jobs']++;
    if ($job['spent'] !== null) {
        $bucket['spent'] += (float)$job['spent'];
        $bucket['known']++;
    } elseif ($job['estimate'] !== null && $job['status'] !== 'failed') {
        $bucket['estimate'] += (float)$job['estimate'];
        $bucket['estimated']++;
    } else {
        $bucket['unknown']++;
    }
    $status = match ($job['status']) {
        'done'=>'done',
        'failed'=>'failed',
        default=>'open',
    };
    $bucket[$status]++;
}

function gdai_usage(int $owner, int $days, string $category): array
{
    if (!in_array($days, [7,30,90], true) || !in_array($category, ['', 'image', 'video', 'audio', 'music'], true)) {
        throw new GdaiError(422, 'Unbekannter Auswertungsfilter.');
    }
    $timezone = new DateTimeZone('Europe/Berlin');
    $end = new DateTimeImmutable('tomorrow', $timezone);
    $start = $end->modify("-$days days");
    $daily = [];
    for ($day = $start; $day < $end; $day = $day->modify('+1 day')) {
        $label = $day->format('Y-m-d');
        $daily[$label] = ['date'=>$label] + gdai_usage_bucket();
    }
    $total = gdai_usage_bucket();
    $byModel = [];
    $models = gdai_models();
    $values = [$owner, $start->getTimestamp(), $end->getTimestamp()];
    $scope = '';
    if ($category !== '') {
        $scope = ' AND category=?';
        $values[] = $category;
    }
    $query = gdai_query('SELECT created,category,model,status,estimate,spent FROM jobs
        WHERE owner=? AND created>=? AND created<?'.$scope, $values);
    while ($job = $query->fetch()) {
        gdai_count_usage($total, $job);
        $day = (new DateTimeImmutable('@'.$job['created']))->setTimezone($timezone)->format('Y-m-d');
        gdai_count_usage($daily[$day], $job);
        $id = $job['model'];
        $byModel[$id] ??= ['id'=>$id, 'name'=>$models[$id]['name'] ?? $id, 'category'=>$job['category']] + gdai_usage_bucket();
        gdai_count_usage($byModel[$id], $job);
    }
    usort($byModel, fn($a,$b)=>($b['spent']+$b['estimate']) <=> ($a['spent']+$a['estimate']) ?: $b['jobs'] <=> $a['jobs']);
    return ['total'=>$total, 'days'=>array_values($daily), 'models'=>$byModel];
}
