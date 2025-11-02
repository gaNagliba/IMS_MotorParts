USE inventory_db;

CREATE TABLE IF NOT EXISTS sales_trends (
    id INT AUTO_INCREMENT PRIMARY KEY,
    month VARCHAR(20) NOT NULL,
    sales INT NOT NULL
);

INSERT INTO sales_trends (month, sales)
VALUES
('January', 5000),
('February', 7000),
('March', 8000),
('April', 6000),
('May', 9000);
