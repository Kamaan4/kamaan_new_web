using Microsoft.Data.Sqlite;
using Newtonsoft.Json;

namespace EmployeeAgent.Services;

public sealed class OutboxService : IDisposable
{
    private readonly string _path;
    private readonly object _lock = new();

    public OutboxService(string dbPath)
    {
        _path = dbPath;
        InitDb();
    }

    private void InitDb()
    {
        lock (_lock)
        {
            using var cx = new SqliteConnection($"Data Source={_path}");
            cx.Open();
            using var cmd = cx.CreateCommand();
            cmd.CommandText = """
                CREATE TABLE IF NOT EXISTS outbox (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  kind TEXT NOT NULL,
                  body TEXT NOT NULL,
                  attempts INTEGER NOT NULL DEFAULT 0,
                  last_error TEXT,
                  created_at REAL NOT NULL
                );
                """;
            cmd.ExecuteNonQuery();
        }
    }

    public void Enqueue(string kind, object body)
    {
        var json = JsonConvert.SerializeObject(body);
        var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() / 1000.0;
        lock (_lock)
        {
            using var cx = new SqliteConnection($"Data Source={_path}");
            cx.Open();
            using var cmd = cx.CreateCommand();
            cmd.CommandText = "INSERT INTO outbox (kind, body, created_at) VALUES ($k, $b, $t);";
            cmd.Parameters.AddWithValue("$k", kind);
            cmd.Parameters.AddWithValue("$b", json);
            cmd.Parameters.AddWithValue("$t", now);
            cmd.ExecuteNonQuery();
        }
    }

    public List<(long Id, string Kind, string Body)> PeekBatch(int limit = 25)
    {
        lock (_lock)
        {
            var list = new List<(long, string, string)>();
            using var cx = new SqliteConnection($"Data Source={_path}");
            cx.Open();
            using var cmd = cx.CreateCommand();
            cmd.CommandText = "SELECT id, kind, body FROM outbox ORDER BY id ASC LIMIT $lim;";
            cmd.Parameters.AddWithValue("$lim", limit);
            using var r = cmd.ExecuteReader();
            while (r.Read())
                list.Add((r.GetInt64(0), r.GetString(1), r.GetString(2)));
            return list;
        }
    }

    public void Delete(long rowId)
    {
        lock (_lock)
        {
            using var cx = new SqliteConnection($"Data Source={_path}");
            cx.Open();
            using var cmd = cx.CreateCommand();
            cmd.CommandText = "DELETE FROM outbox WHERE id = $id;";
            cmd.Parameters.AddWithValue("$id", rowId);
            cmd.ExecuteNonQuery();
        }
    }

    public void MarkFail(long rowId, string err)
    {
        var msg = err.Length > 500 ? err[..500] : err;
        lock (_lock)
        {
            using var cx = new SqliteConnection($"Data Source={_path}");
            cx.Open();
            using var cmd = cx.CreateCommand();
            cmd.CommandText = "UPDATE outbox SET attempts = attempts + 1, last_error = $e WHERE id = $id;";
            cmd.Parameters.AddWithValue("$e", msg);
            cmd.Parameters.AddWithValue("$id", rowId);
            cmd.ExecuteNonQuery();
        }
    }

    public void Dispose() { }
}
