import { Global, Module } from "@nestjs/common";

import { PrismaModule } from "./modules/prisma/prisma.module";
import { ShiftsModule } from "./modules/shifts/shifts.module";
import { WorkersModule } from "./modules/workers/workers.module";
import { WorkplacesModule } from "./modules/workplaces/workplaces.module";

@Global()
@Module({
  imports: [PrismaModule, ShiftsModule, WorkersModule, WorkplacesModule],
})
export class AppModule {}





import os
from flask import Flask, request, jsonify
from init_db import get_db_connection

app = Flask(__name__)

db_conn = None

def snake_to_camel(snake_str: str) -> str:
    components = snake_str.split("_")
    return components[0] + "".join(word.capitalize() for word in components[1:])

def convert_keys_to_camel_case(data):
    if isinstance(data, dict):
        return {snake_to_camel(key): convert_keys_to_camel_case(value) for key, value in data.items()}
    if isinstance(data, list):
        return [convert_keys_to_camel_case(item) for item in data]
    return data

def get_conn():
  global db_conn
  if db_conn is None or db_conn.closed:
    db_conn = get_db_connection()
  return db_conn


@app.route("/api/health")
def health():
    return {"status": "ok"}


@app.route("/api/collection", methods=["GET"])
def get_collection():
  try:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT * FROM book_collection WHERE user_id = 1" ) # would normally be a token or cookie, but ran out of time for proper authentication with jwt
    rows = cur.fetchall()
    columns = [desc[0] for desc in cur.description]
    cur.close()

    if not rows:
      return jsonify({ "error": "No book collection found"}), 404
    result = [dict(zip(columns, row)) for row in rows]
    return jsonify(result)
  except Exception as e:
    return jsonify({"error": str(e)}), 500


@app.route("/api/collection/<string:book_id>", methods=["DELETE"])
def delete_book(book_id):
  try:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("DELETE FROM book_collection WHERE id = %s AND user_id = 1", (book_id,))
    conn.commit()
    cur.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Book not found"}), 404
    return jsonify({"success": True})
  except Exception as e:
      return jsonify({"error": str(e)}), 500


@app.route("/api/collection/<string:book_id>", methods=["PUT"])
def update_book(book_id):
  try:
    body = request.get_json()
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        """
        UPDATE book_collection
        SET title = %s, author = %s, genre = %s,
            total_pages = %s, current_page = %s, notes = %s
        WHERE id = %s AND user_id = 1
        """,
        (
            body["title"],
            body["author"],
            body["genre"],
            body["totalPages"],
            body["currentPage"],
            body.get("notes"),
            book_id,
        ),
    )
    conn.commit()
    cur.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Book not found"}), 404
    return jsonify({"success": True})
  except Exception as e:
    return jsonify({"error": str(e)}), 500


@app.after_request
def apply_camel_case_keys(response):
    if response.content_type == "application/json":
        response.data = app.json.dumps(convert_keys_to_camel_case(response.get_json()))
    return response

if __name__ == "__main__":
    db_conn = get_db_connection()
    print("Connected to the db")
    app.run(host="0.0.0.0", port=5000)

