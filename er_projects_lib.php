<?php
declare(strict_types=1);
function er_projects_assert_owner(int $owner,mixed $expected): void {
    if(!is_string($expected)||$expected!==(string)$owner)throw new DomainException('Das Lernkonto wurde gewechselt. Bitte die Werkstatt neu laden.');
}
// Additive schema: existing learner/project tables and local recovery copies stay intact.
function er_projects_schema(PDO $db): void {
    $db->exec("CREATE TABLE IF NOT EXISTS er_projects(learner_id INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,id TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,payload TEXT NOT NULL,deleted INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(learner_id,id))");
}
function er_projects_apply(PDO $db,int $owner,array $input): array {
    $id=$input['id']??null;$version=$input['version']??null;
    if (!is_string($id)||!preg_match('/^[a-zA-Z0-9_-]{1,100}$/D',$id)||!is_int($version)||$version<0) throw new InvalidArgumentException('Ungültige Projektkennung.');
    $delete=($input['action']??'')==='delete';
    $entry=$input['entry']??null;
    if (!$delete && (!is_array($entry)||($entry['id']??null)!==$id||!is_string($entry['name']??null)||trim($entry['name'])===''||strlen($entry['name'])>480||!is_array($entry['state']['documents']??null))) throw new InvalidArgumentException('Ungültiges Projekt.');
    $payload=$delete?'':json_encode($entry,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    if(strlen($payload)>8*1024*1024)throw new LengthException('Projekt zu groß (höchstens 8 MB).');
    $db->exec('BEGIN IMMEDIATE');
    try {
        $q=$db->prepare('SELECT version FROM er_projects WHERE learner_id=? AND id=?');$q->execute([$owner,$id]);$existing=$q->fetchColumn();
        if (($existing===false?0:(int)$existing)!==$version) {$db->exec('ROLLBACK');return ['ok'=>false,'conflict'=>true,'error'=>'Das Projekt wurde auf einem anderen Gerät geändert. Deine lokale Fassung bleibt erhalten.'];}
        $q=$db->prepare('SELECT COALESCE(SUM(length(payload)),0),SUM(deleted=0) FROM er_projects WHERE learner_id=? AND id<>?');$q->execute([$owner,$id]);$usage=$q->fetch(PDO::FETCH_NUM);
        if (!$delete&&((int)$usage[0]+strlen($payload)>64*1024*1024||(int)$usage[1]>=200)) throw new LengthException('Kontospeicher für Projekte voll. Bitte JSON-Sicherung erstellen.');
        $next=$version+1;
        $q=$db->prepare('INSERT INTO er_projects(learner_id,id,version,payload,deleted) VALUES(?,?,?,?,?) ON CONFLICT(learner_id,id) DO UPDATE SET version=excluded.version,payload=excluded.payload,deleted=excluded.deleted,updated_at=CURRENT_TIMESTAMP');
        $q->execute([$owner,$id,$next,$payload,(int)$delete]);$db->exec('COMMIT');return ['ok'=>true,'version'=>$next];
    } catch(Throwable $e){$db->exec('ROLLBACK');throw $e;}
}
